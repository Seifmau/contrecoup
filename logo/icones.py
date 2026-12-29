# Icônes de l'écran d'accueil : pleines et opaques, iOS et Android arrondissent eux-mêmes les coins
import re
from playwright.sync_api import sync_playwright
s=open('logo/Contrecoup-logo.svg').read();s=re.sub(r'<rect [^>]*/>','<rect x="-50" y="-50" width="1124" height="1124" fill="url(#lg)"/>',s,count=1)
p=sync_playwright().start();b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
for name,n,box in(('apple-touch-icon',180,'130 130 764 764'),('icone-iphone-180',180,'130 130 764 764'),('icone-iphone-167',167,'130 130 764 764'),('icone-iphone-152',152,'130 130 764 764'),('icon-192',192,'130 130 764 764'),('icon-512',512,'130 130 764 764'),('icon-masque-512',512,'0 0 1024 1024')):
  g=b.new_page(viewport={'width':n,'height':n});g.set_content('<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>'+re.sub(r'viewBox="[^"]*"',f'viewBox="{box}"',s,count=1));g.screenshot(path=f'docs/{name}.png');g.close()
b.close();p.stop()
