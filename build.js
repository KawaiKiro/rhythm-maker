const fs=require('fs');
const eng=fs.readFileSync('src/engine.js','utf8');
const html=fs.readFileSync('src/index.html','utf8').replace('<script>/*ENGINE*/</script>',()=>'<script>\n'+eng+'\n</script>');
fs.mkdirSync('app',{recursive:true});
fs.writeFileSync('app/index.html',html);
console.log('built',html.length);
