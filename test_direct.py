#!/usr/bin/env python3
"""
Direct test of FastMRZ on new2.jpeg without Node.js backend
"""
import sys
import os
import json

# Add the fastmrz directory to the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'fastmrz'))

from fastmrz import FastMRZ

def test_direct():
    print("Testing FastMRZ directly on new2.jpeg...\n")
    
    image_path = os.path.join(os.path.dirname(__file__), 'fastmrz', 'data', 'new2.jpeg')
    
    # Check if image exists
    if not os.path.exists(image_path):
        print(f"X Image file not found: {image_path}")
        return
    
    print(f"OK Image file found: {image_path}\n")
    
    # Initialize FastMRZ
    # Try with default tesseract path first, then Windows path if needed
    tesseract_path = None
    if os.name == 'nt':  # Windows
        default_path = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
        if os.path.exists(default_path):
            tesseract_path = default_path
            print(f"OK Using Tesseract at: {tesseract_path}\n")
    
    try:
        if tesseract_path:
            fast_mrz = FastMRZ(tesseract_path=tesseract_path)
        else:
            fast_mrz = FastMRZ()
            print("OK Using Tesseract from PATH\n")
    except Exception as e:
        print(f"X Failed to initialize FastMRZ: {e}")
        return
    
    print("Processing image...\n")
    
    try:
        # Test 1: Get raw MRZ text
        print("=" * 60)
        print("TEST 1: Raw MRZ Text Extraction")
        print("=" * 60)
        raw_mrz = fast_mrz.get_details(image_path, ignore_parse=True)
        print(f"\nRaw MRZ Text:\n{raw_mrz}\n")
        
        # Test 2: Get parsed MRZ details
        print("=" * 60)
        print("TEST 2: Parsed MRZ Details")
        print("=" * 60)
        result = fast_mrz.get_details(image_path, ignore_parse=False, include_checkdigit=True)
        
        print("\nExtracted Details:\n")
        print(json.dumps(result, indent=2, ensure_ascii=False))
        
        if result.get("status") == "SUCCESS" or result.get("mrz_type"):
            print("\n" + "=" * 60)
            print("SUCCESS - MRZ Detected and Extracted!")
            print("=" * 60)
            print("\nKey Information:")
            print(f"  MRZ Type: {result.get('mrz_type', 'N/A')}")
            print(f"  Document Code: {result.get('document_code', 'N/A')}")
            print(f"  Issuer Code: {result.get('issuer_code', 'N/A')}")
            print(f"  Surname: {result.get('surname', 'N/A')}")
            print(f"  Given Name: {result.get('given_name', 'N/A')}")
            print(f"  Document Number: {result.get('document_number', 'N/A')}")
            print(f"  Nationality: {result.get('nationality_code', 'N/A')}")
            print(f"  Birth Date: {result.get('birth_date', 'N/A')}")
            print(f"  Expiry Date: {result.get('expiry_date', 'N/A')}")
            print(f"  Sex: {result.get('sex', 'N/A')}")
            
            if result.get("warnings"):
                print(f"\nWarnings:")
                for warning in result["warnings"]:
                    print(f"  - {warning}")
            elif result.get("note"):
                print(f"\nNote: {result.get('note')}")
        else:
            print("\n" + "=" * 60)
            print("Status:", result.get("status", "UNKNOWN"))
            print("=" * 60)
            print(f"Message: {result.get('status_message', 'No message')}")
            
    except Exception as e:
        print(f"\nX Error processing image: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    test_direct()

