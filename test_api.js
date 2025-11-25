const fs = require('fs');
const path = require('path');
const http = require('http');

function createMultipartFormData(filePath, fieldName) {
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    const fileContent = fs.readFileSync(filePath);
    const fileName = path.basename(filePath);
    
    let body = '';
    
    // Add file field
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\n`;
    body += `Content-Type: image/jpeg\r\n\r\n`;
    
    const bodyBuffer = Buffer.concat([
        Buffer.from(body, 'utf8'),
        fileContent,
        Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')
    ]);
    
    return {
        body: bodyBuffer,
        contentType: `multipart/form-data; boundary=${boundary}`
    };
}

function testAPI() {
    console.log('🧪 Testing Express API Server...\n');
    
    const imagePath = path.join(__dirname, 'fastmrz', 'data', 'new1.jpeg');
    
    // Check if image exists
    if (!fs.existsSync(imagePath)) {
        console.error('✗ Image file not found:', imagePath);
        return;
    }
    
    console.log('✓ Image file found:', imagePath);
    console.log('\n📤 Sending POST request to /api/mrz/process...\n');

    const formData = createMultipartFormData(imagePath, 'image');
    
    const options = {
        hostname: 'localhost',
        port: 3000,
        path: '/api/mrz/process?include_checkdigit=true',
        method: 'POST',
        headers: {
            'Content-Type': formData.contentType,
            'Content-Length': formData.body.length
        }
    };

    const req = http.request(options, (res) => {
        let data = '';

        console.log(`📥 Response Status: ${res.statusCode} ${res.statusMessage}`);

        res.on('data', (chunk) => {
            data += chunk;
        });

        res.on('end', () => {
            try {
                const result = JSON.parse(data);
                console.log('\n✅ API Response:\n');
                console.log(JSON.stringify(result, null, 2));
                
                if (result.status === 'SUCCESS' || result.mrz_type) {
                    console.log('\n📋 Extracted User Details:');
                    console.log('  ┌─────────────────────────────────────┐');
                    console.log('  │ MRZ Type:', (result.mrz_type || 'N/A').padEnd(25), '│');
                    console.log('  │ Document Code:', (result.document_code || 'N/A').padEnd(20), '│');
                    console.log('  │ Issuer Code:', (result.issuer_code || 'N/A').padEnd(22), '│');
                    console.log('  │ Surname:', (result.surname || 'N/A').padEnd(26), '│');
                    console.log('  │ Given Name:', (result.given_name || 'N/A').padEnd(23), '│');
                    console.log('  │ Document Number:', (result.document_number || 'N/A').padEnd(18), '│');
                    console.log('  │ Nationality:', (result.nationality_code || 'N/A').padEnd(22), '│');
                    console.log('  │ Birth Date:', (result.birth_date || 'N/A').padEnd(24), '│');
                    console.log('  │ Expiry Date:', (result.expiry_date || 'N/A').padEnd(23), '│');
                    console.log('  │ Sex:', (result.sex || 'N/A').padEnd(30), '│');
                    console.log('  └─────────────────────────────────────┘');
                    
                    if (result.mrz_text) {
                        console.log('\n📄 Raw MRZ Text:');
                        console.log(result.mrz_text);
                    }
                } else {
                    console.log('\n⚠️  Status:', result.status);
                    console.log('Message:', result.status_message);
                }
            } catch (error) {
                console.error('\n✗ Failed to parse JSON response');
                console.error('Raw response:', data);
                console.error('Error:', error.message);
            }
        });
    });

    req.on('error', (error) => {
        console.error('\n✗ Request failed:', error.message);
        console.error('\n💡 Make sure the server is running: npm start');
        console.error('   Or check if the server is already running on port 3000');
    });

    req.write(formData.body);
    req.end();
}

// Wait a bit for server to start, then test
setTimeout(() => {
    testAPI();
}, 2000);

