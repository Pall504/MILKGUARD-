import os
from datetime import datetime, timedelta
from typing import Optional

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, Column, Integer, String, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import declarative_base, sessionmaker, Session, relationship

SECRET_KEY = os.getenv("SECRET_KEY", "DEV_ONLY_CHANGE_ME_MILKGUARD_SECRET")
ALGORITHM = "HS256"
TOKEN_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./milkguard.db")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {})
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")

app = FastAPI(title="MilkGuard API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False)

class Supplier(Base):
    __tablename__ = "suppliers"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    phone = Column(String, default="")
    village = Column(String, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

class MilkLot(Base):
    __tablename__ = "milk_lots"
    id = Column(Integer, primary_key=True)
    lot_code = Column(String, unique=True, index=True, nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False)
    volume_liters = Column(Float, nullable=False)
    collection_time = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="PENDING")
    notes = Column(String, default="")
    supplier = relationship("Supplier")

class QualityCheck(Base):
    __tablename__ = "quality_checks"
    id = Column(Integer, primary_key=True)
    lot_id = Column(Integer, ForeignKey("milk_lots.id"), nullable=False)
    fat_percent = Column(Float, nullable=False)
    snf_percent = Column(Float, nullable=False)
    temperature_c = Column(Float, nullable=False)
    adulterant_detected = Column(Boolean, default=False)
    passed = Column(Boolean, nullable=False)
    remarks = Column(String, default="")
    checked_at = Column(DateTime, default=datetime.utcnow)
    lot = relationship("MilkLot")

Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def seed_users():
    db = SessionLocal()
    try:
        if not db.query(User).filter(User.username == "collector").first():
            db.add(User(username="collector", password_hash=pwd_context.hash("MilkGuard123!"), role="collector"))
        if not db.query(User).filter(User.username == "quality").first():
            db.add(User(username="quality", password_hash=pwd_context.hash("MilkGuard123!"), role="qualityOfficer"))
        db.commit()
    finally:
        db.close()

seed_users()

class SupplierIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = ""
    village: str = ""

class LotIn(BaseModel):
    lot_code: str = Field(min_length=2, max_length=50)
    supplier_id: int
    volume_liters: float = Field(gt=0, le=100000)
    notes: str = ""

class QualityIn(BaseModel):
    fat_percent: float = Field(ge=0, le=100)
    snf_percent: float = Field(ge=0, le=100)
    temperature_c: float = Field(ge=-20, le=100)
    adulterant_detected: bool = False
    remarks: str = ""

class TankerIn(BaseModel):
    capacity_liters: float = Field(gt=0)
    loaded_liters: float = Field(gt=0)

def current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_error = HTTPException(status_code=401, detail="Invalid authentication credentials",
                                      headers={"WWW-Authenticate": "Bearer"})
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        if not username:
            raise credentials_error
    except JWTError:
        raise credentials_error
    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise credentials_error
    return user

def require_roles(*roles):
    def checker(user: User = Depends(current_user)):
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="You do not have permission for this action")
        return user
    return checker

@app.get("/")
def home():
    return {"app": "MilkGuard", "status": "running", "docs": "/docs"}

@app.post("/auth/token")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == form.username).first()
    if not user or not pwd_context.verify(form.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    expires = datetime.utcnow() + timedelta(minutes=TOKEN_MINUTES)
    token = jwt.encode({"sub": user.username, "role": user.role, "exp": expires}, SECRET_KEY, algorithm=ALGORITHM)
    return {"access_token": token, "token_type": "bearer", "role": user.role, "username": user.username}

@app.get("/auth/me")
def me(user: User = Depends(current_user)):
    return {"username": user.username, "role": user.role}

@app.post("/suppliers")
def create_supplier(data: SupplierIn, db: Session = Depends(get_db), user: User = Depends(require_roles("collector"))):
    supplier = Supplier(**data.dict())
    db.add(supplier); db.commit(); db.refresh(supplier)
    return {"id": supplier.id, "name": supplier.name, "phone": supplier.phone, "village": supplier.village}

@app.get("/suppliers")
def list_suppliers(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return [{"id": s.id, "name": s.name, "phone": s.phone, "village": s.village}
            for s in db.query(Supplier).order_by(Supplier.name).all()]

@app.post("/lots")
def create_lot(data: LotIn, db: Session = Depends(get_db), user: User = Depends(require_roles("collector"))):
    if not db.query(Supplier).filter(Supplier.id == data.supplier_id).first():
        raise HTTPException(status_code=404, detail="Supplier not found")
    if db.query(MilkLot).filter(MilkLot.lot_code == data.lot_code).first():
        raise HTTPException(status_code=409, detail="Lot code already exists")
    lot = MilkLot(**data.dict())
    db.add(lot); db.commit(); db.refresh(lot)
    return lot_view(lot)

def lot_view(lot):
    return {"id": lot.id, "lot_code": lot.lot_code, "supplier_id": lot.supplier_id,
            "supplier": lot.supplier.name if lot.supplier else "", "volume_liters": lot.volume_liters,
            "collection_time": lot.collection_time.isoformat(), "status": lot.status, "notes": lot.notes}

@app.get("/lots")
def list_lots(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return [lot_view(l) for l in db.query(MilkLot).order_by(MilkLot.collection_time.desc()).all()]

@app.post("/lots/{lot_id}/quality-check")
def add_quality_check(lot_id: int, data: QualityIn, db: Session = Depends(get_db),
                      user: User = Depends(require_roles("qualityOfficer"))):
    lot = db.query(MilkLot).filter(MilkLot.id == lot_id).first()
    if not lot:
        raise HTTPException(status_code=404, detail="Milk lot not found")
    passed = (data.fat_percent >= 3.0 and data.snf_percent >= 8.0
              and data.temperature_c <= 8.0 and not data.adulterant_detected)
    check = QualityCheck(lot_id=lot_id, passed=passed, **data.dict())
    lot.status = "RELEASED" if passed else "HOLD"
    db.add(check); db.commit(); db.refresh(check)
    return {"check_id": check.id, "lot_id": lot_id, "passed": passed, "lot_status": lot.status,
            "failed_reasons": failed_reasons(data)}

def failed_reasons(data):
    reasons = []
    if data.fat_percent < 3.0: reasons.append("Fat is below 3.0%")
    if data.snf_percent < 8.0: reasons.append("SNF is below 8.0%")
    if data.temperature_c > 8.0: reasons.append("Temperature is above 8°C")
    if data.adulterant_detected: reasons.append("Adulterant detected")
    return reasons

@app.get("/quality-checks")
def list_checks(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return [{"id": c.id, "lot_id": c.lot_id, "lot_code": c.lot.lot_code,
             "fat_percent": c.fat_percent, "snf_percent": c.snf_percent,
             "temperature_c": c.temperature_c, "adulterant_detected": c.adulterant_detected,
             "passed": c.passed, "remarks": c.remarks, "checked_at": c.checked_at.isoformat()}
            for c in db.query(QualityCheck).order_by(QualityCheck.checked_at.desc()).all()]

@app.get("/collection-history")
def collection_history(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return [lot_view(l) for l in db.query(MilkLot).order_by(MilkLot.collection_time.desc()).all()]

@app.post("/tanker/check")
def tanker_check(data: TankerIn, user: User = Depends(current_user)):
    utilization = (data.loaded_liters / data.capacity_liters) * 100
    return {"capacity_liters": data.capacity_liters, "loaded_liters": data.loaded_liters,
            "remaining_liters": max(data.capacity_liters - data.loaded_liters, 0),
            "utilization_percent": round(utilization, 2),
            "within_capacity": data.loaded_liters <= data.capacity_liters}

@app.get("/dashboard/summary")
def summary(db: Session = Depends(get_db), user: User = Depends(current_user)):
    lots = db.query(MilkLot).all()
    return {"supplier_count": db.query(Supplier).count(), "lot_count": len(lots),
            "pending_lots": sum(l.status == "PENDING" for l in lots),
            "held_lots": sum(l.status == "HOLD" for l in lots),
            "released_lots": sum(l.status == "RELEASED" for l in lots),
            "total_volume_liters": round(sum(l.volume_liters for l in lots), 2)}
