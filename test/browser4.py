import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1280,'height':800}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file:///home/claude/rhythm/app/index.html')
        await pg.set_input_files('#file','test/beat140.wav')
        await pg.wait_for_selector('#setup:not(.hide)',timeout=60000)
        await pg.click('#openSet'); await pg.click('#tabs [data-tab=note]'); await pg.wait_for_timeout(200)
        await pg.click('#shapes [data-s=diamond]')
        await pg.screenshot(path='test/shapes.png')
        await pg.keyboard.press('Escape')
        await pg.click('#rndSeg [data-r=MAX]'); await pg.click('#auto'); await pg.click('[data-d=MAXIMUM]')
        await pg.screenshot(path='test/rnd.png', full_page=True)
        await pg.click('#go'); await pg.wait_for_timeout(5000)
        await pg.screenshot(path='test/game_shape.png')
        print('errors',errs); await b.close()
asyncio.run(main())
