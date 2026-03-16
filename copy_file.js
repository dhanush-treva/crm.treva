const fs = require('fs');
const src = 'new_app_jsx.txt';
const dst = '/c/Users/Dhanush F G/Desktop/treva-invoice/src/App.jsx';
const content = fs.readFileSync(src, 'utf8');
fs.writeFileSync(dst, content, 'utf8');
console.log('done', fs.statSync(dst).size, 'bytes');
