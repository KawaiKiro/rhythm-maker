import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required'])
        c=await b.new_context(viewport={'width':412,'height':915},is_mobile=True,has_touch=True,device_scale_factor=2)
        pg=await c.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file:///home/claude/rhythm/app/index.html')
        await pg.set_input_files('#file','test/beat140.wav')
        await pg.wait_for_selector('#setup:not(.hide)',timeout=60000)
        await pg.screenshot(path='test/m_menu.png',full_page=True)
        await pg.tap('#go'); await pg.wait_for_timeout(2600)
        for i in range(12):
            await pg.touchscreen.tap(60+ (i%4)*100, 500); await pg.wait_for_timeout(120)
        await pg.screenshot(path='test/m_game.png')
        await pg.touchscreen.tap(36,94); await pg.wait_for_timeout(300)
        print('paused visible', await pg.is_visible('#pause'))
        print('judged', await pg.evaluate('1'))
        print('errors',errs); await b.close()
asyncio.run(main())
