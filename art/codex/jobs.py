# 執行：python art/codex/jobs.py [名稱...] — 請 Codex 依下面的規格出圖，原圖存在 art/codex/raw/
# 出圖後用 art/codex/cut.py 去背、縮圖，產生遊戲用的 art/*.png
import subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
STYLE = ('Match the art style of the first attached image exactly (16-bit SNES top-down 3/4 pixel art, same dark outline color and warm palette). '
         'Crisp hard-edged pixels, no anti-aliasing, no blur, no text, no drop shadows on the background. '
         'Background must be one flat solid magenta #FF00FF everywhere outside the sprites (it will be keyed out).')
JOBS_DESC = {
    'sword': 'a swordswoman: light leather-and-steel armor over a tunic, short sword at her hip, small round shield on her back',
    'archer': 'an archer: short hooded cloak with the hood down, bow carried on her back, quiver of arrows',
    'miner': 'a miner: work apron over a tunic, gloves, pickaxe resting on her shoulder',
    'herb': 'a herbalist: simple dress with apron, wicker basket on her arm holding yellow and red flowers (no leaves)',
    'mage': 'a mage: long robe, brown pointed wizard hat, wooden staff with an orange gem',
    'explorer': 'an explorer: short jacket, shorts and boots, leather satchel, goggles resting on her head',
}
HAIR = {
    'pony': 'long ponytail tied high',
    'bob': 'short bob haircut',
    'long': 'long straight hair down to her waist',
}
VILLAGER = ('A character sprite sheet of ONE cute chibi young woman, about 18 years old, {job}. Hairstyle: {hair}. '
            'COLOR RULES (important, these colors are recolored in game): her hair uses ONLY shades of bright cyan/turquoise (around #1ECBE1, with lighter and darker cyan shading); '
            'the main cloth of her outfit (tunic, dress, robe or cloak) uses ONLY shades of bright green (around #3CC83C); '
            'do not use cyan or green anywhere else (no green plants, no cyan gems, no green eyes). Skin, leather, metal and wood use normal colors. '
            'Layout exactly like the second attached image: 4 rows x 3 columns on an even grid; row 1 walking facing down toward the viewer, row 2 walking facing left, '
            'row 3 walking facing right, row 4 walking facing up (back view); columns are left-foot step, standing, right-foot step. '
            'Same body proportions, head size and character size as the second attached image. Same character and colors in every cell, centered, generous magenta spacing.')
BUILD = 'A single building sprite seen from the front in top-down 3/4 view like the reference town, footprint {w} tiles wide and {h} tiles deep, door at the bottom center. {d} Only the building, centered.'
JOBS = {f'v-{j}-{h}': (VILLAGER.format(job=JOBS_DESC[j], hair=HAIR[h]), ['ref.png', 'villager-ref.png']) for j in JOBS_DESC for h in HAIR}
JOBS.update({
    'b-inn': (BUILD.format(w=5, h=3, d='A two-story inn with a blue slate roof, timber frame walls, warm lit windows and a hanging beer-mug sign.'), ['ref.png']),
    'b-house': (BUILD.format(w=3, h=3, d='A small cozy cottage with a yellow thatched roof, stone chimney, flower box under the window.'), ['ref.png']),
    'b-food': (BUILD.format(w=3, h=3, d='A small restaurant with a red tile roof, an orange and white striped awning and a hanging sign showing a loaf of bread.'), ['ref.png']),
    'b-shop': (BUILD.format(w=3, h=3, d='A weapon shop with a brown roof, a crossed-swords sign, an anvil and a rack of swords beside the door.'), ['ref.png']),
    'tiles': ('A tile sheet: exactly 4 columns x 3 rows of square seamless ground tiles on an even grid separated by thin magenta lines. '
              'Row 1: soft plain grass, low contrast, small grass tufts, NO checkerboard pattern (4 variations). Row 2: packed dirt path (4 variations). Row 3: grey cobblestone road (4 variations). '
              'Each tile must tile seamlessly with its neighbours, flat top-down, no objects.', ['ref.png']),
    'decor': ('A sheet of 12 small map objects on an even grid of 4 columns x 3 rows, each centered in its cell with magenta around it. '
              'Row 1: pink flower bush, round green shrub, wooden flower box with red flowers, leafy round tree. '
              'Row 2: short wooden fence section (horizontal), wooden signpost with arrow, grey rock, campfire with stones. '
              'Row 3: pine tree, large boulder, mine entrance in a rock face with wooden beams, stone well.', ['ref.png']),
    'icons': ('A sheet of 8 game resource icons on an even grid of 4 columns x 2 rows, each centered in its cell with magenta around it, bold and readable at small size. '
              'Row 1: stack of gold coins, bundle of wood logs, folded animal hide, golden star. Row 2: iron ore chunk, bundle of herbs, rolled quest scroll, small bed.', ['ref.png']),
})

# ---- 第三階段：世界地圖、區域、魔物、道具、新建築 ----
REGION = [  # (英文描述, 一般魔物 1, 一般魔物 2, 魔王)
    ('sunny green grassland meadow with scattered flowers, a few small trees and a dirt trail', 'a round blue slime', 'a small horned rabbit', 'a huge angry wild boar king with tusks'),
    ('misty deep forest with tall trees, ferns, mushrooms and a little stream', 'a walking red-capped mushroom creature', 'a grey forest wolf', 'an ancient walking tree giant (treant) with glowing eyes'),
    ('old abandoned mine cave interior with rock walls, wooden support beams, mine cart rails and glowing ore crystals', 'a purple cave bat', 'a small rock golem', 'a giant armored mole digging monster with drill claws'),
    ('murky poison swamp with dark water pools, reeds, dead trees and purple mist', 'a frog warrior holding a spear', 'a purple poison snake', 'a three-headed swamp hydra'),
    ('golden sand desert with dunes, cacti and half-buried ancient ruins', 'a red desert scorpion', 'a wrapped mummy', 'a giant sandworm bursting out of the sand'),
    ('snowy mountain plateau with ice rocks, snow-covered pine trees and frozen pond', 'a white snow wolf', 'a small blue ice fairy', 'a huge white-furred yeti king'),
    ('volcano area with black rock, glowing lava rivers and smoke vents', 'an orange fire salamander', 'a molten lava golem', 'a red fire dragon'),
    ('sunken underwater ruins with broken stone pillars, coral, seaweed and bubbles', 'a blue fish-man with a trident', 'a pink glowing jellyfish', 'a giant purple kraken'),
    ('floating sky island above the clouds with grass, small ruins and wind-blown flowers', 'a harpy bird-woman with feathered wings (cute, fully clothed)', 'a small yellow thunderbird', 'a majestic griffin'),
    ('dark demon realm with purple ground, cracked obsidian, bone spikes and a red sky glow', 'a small red imp with a pitchfork', 'a dark armored knight with a black sword', 'a giant demon lord with horns and a cape'),
]
SCENE = ('A top-down 3/4 view game battlefield background of {d}. Landscape 3:2 image, seen from above like the reference, fills the whole image (no magenta, no border). '
         'Keep the middle area mostly open flat ground where characters will stand; put the scenery details around the edges. No characters, no monsters, no text, no UI. Ground must be one continuous natural texture with small varied details, absolutely NOT a checkerboard, NOT a tile grid, no repeating squares.')
MONSTER = ('A sheet of 3 monster sprites in one row on magenta, evenly spaced, each fully inside its third of the image, facing down-left toward the viewer, cute 16-bit RPG style like the reference. '
           'Left: {a}, small (about the size of a villager). Middle: {b}, small (about the size of a villager). Right: the boss, {c}, about twice as big as the others. '
           'Use colors that are NOT magenta or pink-magenta.')
for i, (d, a, b2, c) in enumerate(REGION):
    JOBS[f'r-{i}'] = (SCENE.format(d=d), ['ref.png'])
    JOBS[f'm-{i}'] = (MONSTER.format(a=a, b=b2, c=c), ['ref.png'])
JOBS.update({
    'world': ('A square top-down fantasy world map in the same pixel art style, drawn like an old parchment adventure map with a soft paper border. No text, no labels, no characters. '
              'It shows 10 clearly separated areas connected by a winding dotted dirt trail, each area a distinct little landmark scene, placed at these positions (x%, y% from top-left): '
              'a tiny starting village with red roofs at (50,92); green grassland meadow at (25,80); misty dark green forest at (72,78); a rocky mountain with a mine entrance at (85,56); '
              'a murky purple swamp at (52,58); a yellow sand desert with ruins at (17,55); a white snowy mountain at (16,30); an erupting volcano with lava at (45,33); '
              'sunken ruins in a blue sea bay at (80,32); a floating island above clouds at (70,10); a dark purple demon castle realm with red sky at (25,9). '
              'Every area clearly visible and the same size, plenty of plain land/sea between them.', ['ref.png']),
    'items': ('A sheet of 10 game item icons on an even grid of 5 columns x 2 rows, each centered in its cell with magenta around it, bold and readable at small size. '
              'Row 1: golden ancient relic idol, light-blue ice crystal, glowing orange fire stone, white pearl in an open shell, large blue-white feather. '
              'Row 2: dark purple demon crystal, purple poison mushroom, blue hexagonal upgrade gem, rainbow glowing awakening gem, torn old map piece.', ['ref.png']),
    'gear': ('A sheet of 15 equipment icons on an even grid of 5 columns x 3 rows, each centered in its cell with magenta around it, bold and readable at small size. Each row gets fancier from left to right. '
             'Row 1 (weapons): bronze short sword, steel long sword, silver-blue mithril sword, bone-white dragon fang sword, golden star sword with a glow. '
             'Row 2 (armor): brown leather vest, grey chainmail shirt, silver-blue mithril breastplate, red dragon scale armor, golden star armor. '
             'Row 3 (accessories): wooden lucky charm on a string, silver ring, sapphire amulet, dragon eye pendant, golden star tiara.', ['ref.png']),
    'b-armor': (BUILD.format(w=3, h=3, d='An armor shop with a green-grey slate roof, a big shield-shaped sign, a suit of armor on a stand beside the door.'), ['ref.png']),
    'b-smith': (BUILD.format(w=3, h=3, d='A blacksmith forge with a dark roof, a big stone chimney with glowing fire inside, an anvil and a water barrel outside.'), ['ref.png']),
    'b-church': (BUILD.format(w=3, h=3, d='A small white village chapel with a blue roof, a bell tower with a golden bell on top, a round rose window, wooden double doors, flower bushes beside the door.'), ['ref.png']),
    'b-pot': (BUILD.format(w=2, h=2, d='A big black iron witch cauldron bubbling with bright blue liquid over a small fire, under a little wooden canopy roof, a few barrels beside it.'), ['ref.png']),
    # 第五階段後：高級裝飾、料理圖示
    'decor2': ('A sheet of 6 fancy village decorations on an even grid of 3 columns x 2 rows, each centered in its cell with magenta around it, seen from the front in top-down 3/4 view like the reference town. '
               'Row 1: a round stone water fountain with sparkling blue water (2x2 tiles size), a white marble goddess statue on a pedestal (1 tile, tall), a clear light-blue ice sculpture of a swan on a small base (1 tile). '
               'Row 2: a tall iron brazier with bright orange flames (1 tile), a small wooden windmill with white cloth sails (2x2 tiles size), a glowing dark purple crystal obelisk on a stone base (1 tile).', ['ref.png']),
    'dishes': ('A sheet of 10 food dish icons on an even grid of 5 columns x 2 rows, each centered in its cell with magenta around it, bold and readable at small size, each served on a plate or in a bowl. '
               'Row 1: hearty meat stew in a bowl, creamy mushroom soup, a wooden lunch box with rice and sausage, green herbal rice porridge, a cup of golden spiced tea. '
               'Row 2: shaved ice dessert with syrup, spicy red curry with rice, a seafood platter with shrimp and fish, a fluffy souffle pancake, a bubbling dark red hot pot.', ['ref.png']),
    'icon': ('A square mobile app icon for a cozy fantasy village quest game, filling the whole square edge to edge (NO magenta, no rounded corners, no border). ABSOLUTELY NO TEXT anywhere: no letters, no words, no numbers, no runes, no scribbles on the scrolls, board, banner or signs; the papers are blank or show only simple pictures. '
             'Composition: in the center a cute chibi young woman adventurer with a ponytail and a short sword, smiling, standing in front of a wooden quest notice board with a few pinned paper quest scrolls; '
             'behind her a small village with red and thatched roofs and a guild hall with a crossed-swords banner; warm sunset sky, green grass. Bold, simple, readable at small size, strong silhouette.', ['ref.png', 'villager-ref.png']),
})

def run(name):
    out = os.path.join(RAW, name + '.png')
    if os.path.exists(out): return name, 'skip'
    prompt, imgs = JOBS[name]
    msg = f'Use your image generation tool to create ONE image and save it in the current folder as {name}.png. Do not write code. {STYLE if name != "icon" else STYLE.split(" Background must")[0]} {prompt}'
    r = subprocess.run(['codex', 'exec', '--skip-git-repo-check', '-s', 'workspace-write', '-C', RAW, msg, '-i', *imgs],
                       capture_output=True, text=True, encoding='utf8', errors='replace', timeout=900, shell=os.name == 'nt')
    return name, 'ok' if os.path.exists(out) else 'FAIL ' + r.stdout[-300:] + r.stderr[-300:]

if __name__ == '__main__':
    names = sys.argv[1:] or list(JOBS)
    with ThreadPoolExecutor(6) as ex:
        for name, res in ex.map(run, names): print(name, res, flush=True)
