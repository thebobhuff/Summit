import sys
import os
print(f"CWD: {os.getcwd()}")
print(f"Path: {sys.path}")
try:
    import src
    print("Import src success")
except ImportError as e:
    print(f"Import src failed: {e}")
