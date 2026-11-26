# Data model

- User: username, password hash, role (`collector` or `qualityOfficer`)
- Supplier: name, phone, village, created timestamp
- MilkLot: unique lot code, supplier, volume, collection timestamp, status, notes
- QualityCheck: lot, fat %, SNF %, temperature, adulterant flag, pass/fail, remarks, timestamp

A failed quality check changes the related lot status to `HOLD`; a passing check changes it to `RELEASED`.

## Starter quality rules
Fat >= 3.0%, SNF >= 8.0%, temperature <= 8°C, adulterant flag false.
These are illustrative defaults and must be replaced with standards approved for the actual milk type, lab process, and applicable regulations.
