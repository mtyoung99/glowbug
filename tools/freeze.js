/* Freezes the Classic mazes into js/maze.js so later generator changes never alter them.
   Run: node tools/freeze.js   (only when deliberately changing the Classic mazes) */
const fs=require('fs'),path=require('path');const f=path.join(__dirname,'../js/maze.js');
let src=fs.readFileSync(f,'utf8');
src=src.replace(/const FROZEN=\{[\s\S]*?\n\/\/ END FROZEN\n/,'const FROZEN={};\n// END FROZEN\n');fs.writeFileSync(f,src);
delete require.cache[require.resolve(f)];const MZ=require(f);
const out='const FROZEN={\n'+MZ.CLASSIC.map(c=>'  '+c.id+':'+JSON.stringify(MZ.generate(c.seed,c.opt))).join(',\n')+'\n};\n';
src=src.replace('const FROZEN={};\n// END FROZEN\n',out+'// END FROZEN\n');fs.writeFileSync(f,src);console.log('froze',MZ.CLASSIC.length,'mazes');
