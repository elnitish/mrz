const express = require('express');
const multer = require('multer');
const cors = require('cors');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve static files from public directory

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error, null);
    }
  },
  filename: (req, file, cb) => {
    // Generate unique filename with timestamp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'mrz-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept image files only
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/bmp', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only image files are allowed.'), false);
    }
  }
});

/**
 * Health check endpoint
 */
app.get('/healthMrz', (req, res) => {
  res.json({ status: 'OK', message: 'MRZ Backend is running' });
});

/**
 * Process MRZ from uploaded image
 * POST /api/mrz/process
 * 
 * Body: multipart/form-data with 'image' field
 * Query params:
 *   - ignore_parse: boolean (default: false) - return raw text instead of parsed JSON
 *   - include_checkdigit: boolean (default: true) - include checkdigit in response
 */
app.post('/api/mrz/process', upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      status: 'ERROR',
      status_message: 'No image file provided. Please upload an image using the "image" field.'
    });
  }

  const imagePath = req.file.path;
  const ignoreParse = req.query.ignore_parse === 'true';
  const includeCheckdigit = req.query.include_checkdigit !== 'false';

  try {
    // Prepare input for Python script
    const inputData = {
      image_path: imagePath,
      tesseract_path: process.env.TESSERACT_PATH || null,
      ignore_parse: ignoreParse,
      include_checkdigit: includeCheckdigit
    };

    // Call Python script
    const pythonScript = path.join(__dirname, 'python_bridge.py');
    const pythonProcess = spawn('python', [pythonScript], {
      cwd: __dirname
    });

    let stdout = '';
    let stderr = '';

    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    pythonProcess.on('close', async (code) => {
      try {
        // Clean up uploaded file
        await fs.unlink(imagePath).catch(() => {});

        if (code !== 0) {
          console.error('Python script error:', stderr);
          return res.status(500).json({
            status: 'ERROR',
            status_message: `Python script execution failed: ${stderr || 'Unknown error'}`,
            error: true
          });
        }

        // Parse Python script output
        let result;
        try {
          result = JSON.parse(stdout);
        } catch (parseError) {
          console.error('JSON parse error:', parseError);
          console.error('Python output:', stdout);
          return res.status(500).json({
            status: 'ERROR',
            status_message: 'Failed to parse Python script output',
            error: true
          });
        }

        // Return the result
        if (result.error || result.status === 'ERROR') {
          return res.status(400).json(result);
        }

        res.json(result);

      } catch (error) {
        console.error('Error processing response:', error);
        res.status(500).json({
          status: 'ERROR',
          status_message: `Server error: ${error.message}`,
          error: true
        });
      }
    });

    // Send input to Python script
    pythonProcess.stdin.write(JSON.stringify(inputData));
    pythonProcess.stdin.end();

  } catch (error) {
    // Clean up uploaded file on error
    await fs.unlink(imagePath).catch(() => {});
    
    console.error('Error processing request:', error);
    res.status(500).json({
      status: 'ERROR',
      status_message: `Server error: ${error.message}`,
      error: true
    });
  }
});

/**
 * Process MRZ from base64 encoded image
 * POST /api/mrz/process-base64
 * 
 * Body: JSON with 'image' field containing base64 string
 * Query params: same as /api/mrz/process
 */
app.post('/api/mrz/process-base64', async (req, res) => {
  const { image } = req.body;

  if (!image) {
    return res.status(400).json({
      status: 'ERROR',
      status_message: 'No image data provided. Please provide base64 encoded image in "image" field.'
    });
  }

  try {
    // Decode base64 and save to temporary file
    const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const tempFilePath = path.join(__dirname, 'uploads', `mrz-base64-${uniqueSuffix}.jpg`);

    // Ensure uploads directory exists
    await fs.mkdir(path.dirname(tempFilePath), { recursive: true });
    await fs.writeFile(tempFilePath, buffer);

    const ignoreParse = req.query.ignore_parse === 'true';
    const includeCheckdigit = req.query.include_checkdigit !== 'false';

    // Prepare input for Python script
    const inputData = {
      image_path: tempFilePath,
      tesseract_path: process.env.TESSERACT_PATH || null,
      ignore_parse: ignoreParse,
      include_checkdigit: includeCheckdigit
    };

    // Call Python script
    const pythonScript = path.join(__dirname, 'python_bridge.py');
    const pythonProcess = spawn('python', [pythonScript], {
      cwd: __dirname
    });

    let stdout = '';
    let stderr = '';

    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    pythonProcess.on('close', async (code) => {
      try {
        // Clean up temporary file
        await fs.unlink(tempFilePath).catch(() => {});

        if (code !== 0) {
          console.error('Python script error:', stderr);
          return res.status(500).json({
            status: 'ERROR',
            status_message: `Python script execution failed: ${stderr || 'Unknown error'}`,
            error: true
          });
        }

        // Parse Python script output
        let result;
        try {
          result = JSON.parse(stdout);
        } catch (parseError) {
          console.error('JSON parse error:', parseError);
          console.error('Python output:', stdout);
          return res.status(500).json({
            status: 'ERROR',
            status_message: 'Failed to parse Python script output',
            error: true
          });
        }

        // Return the result
        if (result.error || result.status === 'ERROR') {
          return res.status(400).json(result);
        }

        res.json(result);

      } catch (error) {
        console.error('Error processing response:', error);
        res.status(500).json({
          status: 'ERROR',
          status_message: `Server error: ${error.message}`,
          error: true
        });
      }
    });

    // Send input to Python script
    pythonProcess.stdin.write(JSON.stringify(inputData));
    pythonProcess.stdin.end();

  } catch (error) {
    console.error('Error processing request:', error);
    res.status(500).json({
      status: 'ERROR',
      status_message: `Server error: ${error.message}`,
      error: true
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        status: 'ERROR',
        status_message: 'File too large. Maximum size is 10MB.'
      });
    }
  }
  
  res.status(500).json({
    status: 'ERROR',
    status_message: error.message || 'Internal server error',
    error: true
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 MRZ Backend server is running on http://localhost:${PORT}`);
  console.log(`📝 Health check: http://localhost:${PORT}/health`);
  console.log(`📤 Upload endpoint: http://localhost:${PORT}/api/mrz/process`);
  console.log(`📤 Base64 endpoint: http://localhost:${PORT}/api/mrz/process-base64`);
});

