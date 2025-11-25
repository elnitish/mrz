#!/usr/bin/env python3
"""
Python bridge script to process MRZ from images.
This script is called from Node.js Express backend.
"""
import sys
import json
import os
from pathlib import Path

# Add the fastmrz directory to the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'fastmrz'))

from fastmrz import FastMRZ

def process_mrz(image_path, tesseract_path=None, ignore_parse=False, include_checkdigit=True):
    """
    Process MRZ from image file.
    
    Args:
        image_path: Path to the image file
        tesseract_path: Optional path to Tesseract executable
        ignore_parse: If True, return raw text instead of parsed JSON
        include_checkdigit: Include checkdigit in parsed output
    
    Returns:
        Dictionary with MRZ data or error message
    """
    try:
        # Initialize FastMRZ
        if tesseract_path:
            fast_mrz = FastMRZ(tesseract_path=tesseract_path)
        else:
            fast_mrz = FastMRZ()
        
        # Process the image
        result = fast_mrz.get_details(
            image_path,
            input_type="imagepath",
            ignore_parse=ignore_parse,
            include_checkdigit=include_checkdigit
        )
        
        # If result is a string (raw text), convert to dict
        if isinstance(result, str):
            return {
                "status": "SUCCESS",
                "mrz_text": result,
                "raw": True
            }
        
        # Return the result dictionary
        return result
        
    except Exception as e:
        return {
            "status": "ERROR",
            "status_message": str(e),
            "error": True
        }

if __name__ == "__main__":
    # Read input from stdin (JSON)
    input_data = json.loads(sys.stdin.read())
    
    image_path = input_data.get("image_path")
    tesseract_path = input_data.get("tesseract_path")
    ignore_parse = input_data.get("ignore_parse", False)
    include_checkdigit = input_data.get("include_checkdigit", True)
    
    if not image_path:
        result = {
            "status": "ERROR",
            "status_message": "No image_path provided",
            "error": True
        }
    else:
        result = process_mrz(image_path, tesseract_path, ignore_parse, include_checkdigit)
    
    # Output result as JSON
    print(json.dumps(result, ensure_ascii=False))

