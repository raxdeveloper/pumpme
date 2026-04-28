const fs = require('fs');
const content = fs.readFileSync('e:/pump.me/frontend/src/app/page.tsx', 'utf8');

// Find start of Hero
const heroStartStr = '<section className="relative z-10 w-full"><div className="mx-auto flex w-full max-w-[936px] flex-col items-center px-4 pt-6 md:px-6 md:pb-[11px] md:pt-[63px]">';
const startIdx = content.indexOf(heroStartStr);

// Find start of ComparisonCards (which we don't want to include)
const compareStartStr = 'Why pumpme.tech Wins';
const compareTextIdx = content.indexOf(compareStartStr);
const endIdx = content.lastIndexOf('<section', compareTextIdx);

if (startIdx !== -1 && endIdx !== -1) {
  let extracted = content.substring(startIdx, endIdx);
  // We should wrap it in a functional component
  let newComponent = `import React from 'react';\n\nexport default function HeroShowcase() {\n  return (\n    <>\n      ${extracted}\n    </>\n  );\n}\n`;
  fs.writeFileSync('components/HeroShowcase.tsx', newComponent);
  console.log("Success! Extracted bytes:", extracted.length);
} else {
  console.log("Failed to find boundaries", {startIdx, compareTextIdx, endIdx});
}
