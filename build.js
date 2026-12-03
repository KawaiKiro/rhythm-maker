const fs=require('fs');
const eng=fs.readFileSync('src/engine.js','utf8');
let model='';
if (fs.existsSync('src/model.json')) model='\nRG.MODEL='+fs.readFileSync('src/model.json','utf8').trim()+';\n';
const html=fs.readFileSync('src/index.html','utf8').replace('<script>/*ENGINE*/</script>',()=>'<script>\n'+eng+model+'\n</script>');
fs.mkdirSync('app',{recursive:true});
fs.writeFileSync('app/index.html',html);
console.log('built',html.length, model?'with model':'no model');
