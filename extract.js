const fs = require('fs');
const content = fs.readFileSync('e:/pump.me/frontend/src/app/page.tsx', 'utf8');
const marker = 'Why pumpme.tech Wins';
const markerIdx = content.indexOf(marker);

if(markerIdx !== -1) {
  const startIdx = content.lastIndexOf('<section', markerIdx);
  const endStr = 'bg-pattren-tcYTtnaS.png" />';
  let endIdx = content.indexOf(endStr, markerIdx);
  if (endIdx !== -1) {
    endIdx += endStr.length;
    // We want the closing tag after this image.
    // The structure was: 
    // <section>
    //   ...
    //   <img ... src="...tcYTtnaS.png" />
    //   <div className="absolute left-1/2 top-[240px] z-10 flex -translate-x-1/2 flex-col items-center gap-3" ...>...</div>
    //   ... wait, let's just find the next </section> after startIdx
    
    // Instead of looking for the image, let's just balance tags starting from startIdx!
    let i = startIdx;
    let depth = 0;
    while (i < content.length) {
      if (content.substr(i, 8) === '<section') {
        depth++;
        i += 8;
      } else if (content.substr(i, 10) === '</section>') {
        depth--;
        if (depth === 0) {
          fs.writeFileSync('extracted_compare.tsx', content.substring(startIdx, i + 10));
          console.log('Extracted length:', i + 10 - startIdx);
          break;
        }
        i += 10;
      } else {
        i++;
      }
    }
  }
} else {
  console.log('Marker not found');
}
