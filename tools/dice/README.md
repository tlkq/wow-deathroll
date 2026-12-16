Source for the 3D dice. Rebuild with:

    npm i three@0.170 esbuild
    npx esbuild entry.js --bundle --minify --format=iife --legal-comments=eof --outfile=../../preview/dice.js

Then bump DICE_VERSION in app.js.
