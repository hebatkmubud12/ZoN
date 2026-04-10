@echo off
:: Mengunci lokasi agar selalu di folder tempat file ini berada
cd /d "%~dp0"
title ZON AI - DEBUG LAUNCHER

echo ====================================================
echo   ZON AI - MANUAL DEBUG LAUNCHER
echo ====================================================
echo.

:: 1. Verifikasi folder .venv menggunakan path absolut relatif ke script
if not exist "%~dp0.venv\Scripts\python.exe" (
    echo [ERROR] Folder .venv tidak ditemukan di: "%~dp0.venv"
    echo [INFO] Mencoba menjalankan setup_project.bat...
    call "%~dp0setup_project.bat"
)

if not exist "%~dp0.venv\Scripts\python.exe" (
    echo [CRITICAL] Gagal membuat environment. 
    echo Pastikan Python sudah terinstal di komputer Anda.
    pause
    exit /b 1
)

:: 2. Konfigurasi
set FLASK_APP=server.py
set FLASK_ENV=development

:: 3. Jalankan Server
echo [ZON AI] Memulai Server Flask...
echo.
"%~dp0.venv\Scripts\python.exe" "%~dp0server.py"

:: Jika terjadi error, jendela tidak akan langsung menutup
if %errorlevel% neq 0 (
    echo.
    echo [PENTING] Server berhenti dengan kode error: %errorlevel%
    echo Silakan periksa apakah Port 5001 sudah dipakai aplikasi lain.
    pause
)

echo.
echo [ZON AI] Proses selesai.
pause
