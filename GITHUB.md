# Push to GitHub

1. Extract `MilkGuard.zip`.
2. Open the extracted `MilkGuard` folder in VS Code.
3. Open Terminal in VS Code.
4. Run:
   ```bash
   git init
   git add .
   git commit -m "Initial MilkGuard application"
   ```
5. Create an empty repository on GitHub named `MilkGuard`.
6. Copy the repository HTTPS URL and run:
   ```bash
   git branch -M main
   git remote add origin YOUR_REPOSITORY_URL
   git push -u origin main
   ```

Do not commit `.env`, database files, passwords, or real customer/supplier data.
