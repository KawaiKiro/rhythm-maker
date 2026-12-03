import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1280,'height':800}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file:///home/claude/rhythm/app/index.html')
        await pg.set_input_files('#file','/tmp/song/song.mp3')
        await pg.wait_for_selector('#setup:not(.hide)',timeout=90000)
        print('learned:',(await pg.inner_text('#cards')).replace('\n',' '))
        await pg.click('#genSeg [data-g="0"]'); await pg.wait_for_timeout(500)
        print('rules  :',(await pg.inner_text('#cards')).replace('\n',' '))
        await pg.click('#genSeg [data-g="1"]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='test/gen.png',full_page=True)
        await pg.click('#auto'); await pg.click('[data-d=MAXIMUM]'); await pg.click('#go'); await pg.wait_for_timeout(40000)
        await pg.screenshot(path='test/game_real.png')
        print('errors',errs); await b.close()
asyncio.run(main())
