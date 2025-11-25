const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;

async function testPythonBridge() {
    console.log('🧪 Testing Python Bridge with new1.jpeg...\n');
    
    const imagePath = path.join(__dirname, 'fastmrz', 'data', 'new1.jpeg');
    
    // Check if image exists
    try {
        await fs.access(imagePath);
        console.log('✓ Image file found:', imagePath);
    } catch (error) {
        console.error('✗ Image file not found:', imagePath);
        return;
    }

    const inputData = {
        image_path: imagePath,
        tesseract_path: process.env.TESSERACT_PATH || null,
        ignore_parse: false,
        include_checkdigit: true
    };

    console.log('\n📤 Sending request to Python bridge...');
    console.log('Input:', JSON.stringify(inputData, null, 2));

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
        console.log('\n📥 Python process exited with code:', code);
        
        if (stderr) {
            console.log('\n⚠️  Python stderr:', stderr);
        }

        if (code !== 0) {
            console.error('\n✗ Python script failed');
            console.error('Error:', stderr);
            return;
        }

        try {
            const result = JSON.parse(stdout);
            console.log('\n✅ Success! Extracted MRZ Details:\n');
            console.log(JSON.stringify(result, null, 2));
            
            if (result.status === 'SUCCESS') {
                console.log('\n📋 Key Information:');
                console.log('  MRZ Type:', result.mrz_type);
                console.log('  Document Code:', result.document_code);
                console.log('  Issuer Code:', result.issuer_code);
                console.log('  Surname:', result.surname);
                console.log('  Given Name:', result.given_name);
                console.log('  Document Number:', result.document_number);
                console.log('  Nationality:', result.nationality_code);
                console.log('  Birth Date:', result.birth_date);
                console.log('  Expiry Date:', result.expiry_date);
                console.log('  Sex:', result.sex);
            } else {
                console.log('\n⚠️  Status:', result.status);
                console.log('Message:', result.status_message);
            }
        } catch (parseError) {
            console.error('\n✗ Failed to parse JSON output');
            console.error('Raw output:', stdout);
            console.error('Parse error:', parseError.message);
        }
    });

    // Send input to Python script
    pythonProcess.stdin.write(JSON.stringify(inputData));
    pythonProcess.stdin.end();
}

// Run the test
testPythonBridge().catch(console.error);

