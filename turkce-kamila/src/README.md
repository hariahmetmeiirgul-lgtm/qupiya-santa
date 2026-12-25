Қайта жинау (`turkce-kamila` ішінде):

    npm i three@0.188 esbuild
    npx esbuild src/main.js --bundle --minify --format=iife --outfile=main.js
    npx esbuild src/scene.js --bundle --minify --format=iife --global-name=TKScene --outfile=scene.js
