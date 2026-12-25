"""Бүкіл сайтты бір HTML файлға жинайды: python3 src/standalone.py out.html (turkce-kamila ішінен)"""
import re,base64,json,sys
b=lambda p,m:f'data:{m};base64,'+base64.b64encode(open(p,'rb').read()).decode()
h=open('index.html').read(); css=open('fonts.css').read()+open('style.css').read()
css=re.sub(r'url\((img/[^)]+)\)',lambda m:'url('+b(m[1],'image/webp')+')',css)
css=re.sub(r'url\((fonts/[^)]+)\)',lambda m:'url('+b(m[1],'font/woff2')+')',css)
h=re.sub(r'<link rel="preload"[^>]*>\n|<link rel="stylesheet" href="fonts.css">\n','',h).replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
imgs={n:b(f'img/{n}.webp','image/webp') for n in ['yagmur','emine','hakan','kamila-sq','sertifika']}
h=re.sub(r'src="(img/[^"]+)"',lambda m:'src="'+b(m[1],'image/webp')+'"',h)
js=open('scene.js').read()+open('main.js').read().replace('</script','<\\/script')
h=h.replace('<script src="main.js" defer></script>','<script>window.TK_IMG='+json.dumps(imgs)+'</script><script>'+js+'</script>')
open(sys.argv[1],'w').write(h)
