Set WshShell = CreateObject("WScript.Shell") 
WshShell.CurrentDirectory = "C:\Users\LENOVO\OneDrive\Desktop\zzoonn.ai\AIKONSUL\" 
WshShell.Run "cmd /c .\.venv\Scripts\python.exe server.py", 0, False 
