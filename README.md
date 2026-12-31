# Minecraft 2D Platformer

A lightweight, browser-based 2D recreation of Minecraft built from scratch using HTML5 Canvas, CSS, and vanilla JavaScript. This project translates the core mechanics of the classic open-world voxel game into a scrolling 2D platformer environment.

---

## 🚀 Key Features

* **Endless World:** New land appears as you walk, in both directions, with hills, forests, lakes and beaches. The ground is 128 blocks deep, with groups of ore and diamonds near the bottom. Every world is different.
* **Smart Performance Rendering:** Keeps the game running butter-smooth by culling anything outside your active viewport so the engine doesn't waste resources rendering invisible blocks. If performance ever dips, hitting the `L` key instantly swaps out the heavy PNG textures for fast, flat-color hex boxes.
* **Strict Mining Reach:** Keeps gameplay fair by enforcing a maximum reach limit. Using clean coordinate math, the game calculates the exact pixel distance between the player's center and the target block—if you're further than 4 blocks ($128\text{px}$) away, you can't touch it.
* **Smart Hotbar & Tool Matching:** Features a fully functional 9-slot hotbar that keeps track of active items, stack sizes, and tools, plus a 27-slot backpack (`E`) that fills up once the hotbar is full. Stacks hold up to 64 items. Every block has its own hardness, like in Minecraft: a Pickaxe is fastest for stone/ores, a Shovel for dirt, and an Axe for logs. Tools come in wood, stone, iron and diamond, each faster and longer lasting than the last. Iron ore needs a stone Pickaxe, and diamonds need an iron one. Bare hands and the wrong tool work too, just much slower, and stone and ores drop nothing without a Pickaxe.
* **Minecraft Skins:** The player is drawn and animated from a normal 64x64 skin file. Replace `assets/images/player/skin.png` to change it. Flat color mode (`L`) uses a simple blocky player instead.
* **Furnaces & Chests:** Smelt iron, sand, cobblestone and logs with six kinds of fuel, also while the furnace is closed. Chests hold 27 stacks. Breaking either one drops everything inside.
* **Health:** 10 hearts, with fall damage from more than 5 blocks up and drowning after 15 seconds under water. When you die, everything you carry drops where it happened.
* **Hunger:** Sprinting, jumping, mining and healing make you hungry. A full stomach heals you, an empty one slowly hurts, and below 3.5 drumsticks you can't sprint. Hold right click to eat.
* **Animals:** Herds of pigs and cows wander around, climb hills, swim, avoid cliffs and run away when hit. They drop meat to cook in a furnace, and look different in cold and warm biomes. Every tool has its own damage and recovery time.
* **Fog:** Underground is black until you get there. Digging shows the open space around you and one block into the walls, and places you leave behind turn darker.
* **Fair View:** The game always shows the same part of the world, so zooming out in the browser or using a bigger window doesn't let you see further.
* **Background Walls:** Dug-out ground leaves a darker dirt, sand or stone wall behind it, so tunnels feel like they are inside the earth.
* **Light & Torches:** Caves are dark. Skylight shines down shafts and fades sideways, and torches and burning furnaces light up the rest, with the same light levels as Minecraft. Torches stand on the floor, lean on blocks or hang on the background wall, and water washes them away. A torch in your hand lights the way too, but only placed ones keep monsters away.
* **Caves & Treasure:** Winding tunnels and big rooms run through the whole underground, with slopes leading down from the surface. Next to the caves are mossy cobblestone dungeons, each with a chest full of random loot and a zombie or skeleton spawner.
* **Map & Compass:** Craft paper from sugar cane and a compass from iron and redstone, then put them together into a map. Right click to start it, and it fills in with everything you explore while holding it. The compass points back to where you started.
* **Sugar Cane:** Grows next to lakes, up to 3 blocks tall. You can plant it anywhere close to water.
* **Zombies:** They show up where it is completely dark, hunt you when they see you, and burn under the open sky. Torches keep them away. Every dungeon has a spawner that keeps making more until you light it up or break it.
* **Skeletons:** Keep their distance and shoot arrows at you. They drop bones, arrows and sometimes their bow.
* **Creepers:** Sneak up on you, flash white and blow up, together with the ground around them. Walk away in time and they calm down again.
* **Bow & Arrows:** Hold right click to pull the bow and let go to shoot. A full pull does the most damage, and you can pick your arrows up again.
* **Crouching:** Fit through gaps of 2 blocks, and crouch in the air to jump on top of 4 blocks instead of 3.
* **Critical Hits:** Hit something while you are falling for half more damage.
* **Line of Sight:** Blocks hidden behind other blocks can't be mined, placed or used, and new blocks have to touch an existing one.
* **Falling Sand:** Sand drops when there is nothing under it, and replaces water it lands in.
* **Item Drops:** Mined blocks pop out as items that fall, float in water, and fly to you when you get close. Matching items on the ground merge into one stack, and anything left behind disappears after 5 minutes.
* **Crafting:** Combine items in a 2x2 grid in the inventory, or place a crafting table for a 3x3 grid. Recipes work anywhere in the grid.
* **Visual Block Breaking Progress:** Cracks spread over the block in 10 stages while you hold Left Click, and bits of it fly off. Let go early, move to another block or switch items and you start over.
* **Platformer Physics & Drop-Through Mechanics:** Runs on precise gravity and collision loops ($V_x = 3$, Gravity = $0.6$ rising / $0.85$ falling, Jump Force = $-11.5$) to make jumping and moving feel solid. It also supports semi-solid platforms like Leaves and Wood, meaning you can walk right over them or hold the crouch key (`Ctrl`) to drop straight through.
* **Interactive Audio Track Selector:** Includes a live-switching soundtrack manager loaded with classic tracks like `Sweden` and `Alpha`. Players can click through the custom soundboard UI to swap audio streams or mute the game instantly without breaking the gameplay loop.

---

## 📸 Visual Demonstration

### Main Title Screen
The game kicks off with a classic title dashboard. Before jumping into the world, you can pick the biome you want to play in.

![Main Game Menu](docs/main_menu.webp)

### Custom Setup & Biome Selection
Choose the biome for your endless world:

![Biome Selection Screen](docs/biome_selection.webp)

### Gameplay & Mining Mechanics
Mine and build elements safely inside a precision-calculated interaction boundary centered around the player asset:

![Gameplay Mechanics](docs/gameplay.png)

---

## 🎮 Controls

| Action / Shortcut | Input Source |
| :--- | :--- |
| **Move Left / Right** | `A` / `D` or `Left` / `Right Arrow` | 
| **Sprint** | Hold `Shift` |
| **Jump** | `Spacebar` / `W` / `Up Arrow` | 
| **Swim Up / Dive** (in water) | Hold `Jump` / `Crouch` |
| **Crouch / Drop-Through** | Hold `Ctrl` / `Down Arrow` |
| **Crouch Jump** | Hold `Crouch` while in the air |
| **Mine Voxel Element** | `Left Click` | 
| **Place Selected Item** | `Right Click` | 
| **Attack** | `Left Click` on an animal | 
| **Start a Map** | `Right Click` with an empty map in your hand | 
| **Shoot** | Hold `Right Click` with a bow, then let go | 
| **Eat** | Hold `Right Click` with food in your hand | 
| **Throw One Item** | `Q`, or `Ctrl` + `Q` for the whole stack. Also works over a slot in the inventory | 
| **Throw Held Stack** (inventory open) | `Click` outside the window | 
| **Open / Close Inventory** | `E` | 
| **Move Items** (inventory open) | `Left Click` to move a stack, `Right Click` to take half or place one | 
| **Spread Items** (holding a stack) | Drag with `Left Click` to split it evenly, or with `Right Click` to leave one in each slot | 
| **Collect Items** (inventory open) | `Double Click` to gather the same item into one stack | 
| **Quick Move** (inventory open) | `Shift` + `Click`, `Shift` + `Double Click` for every stack of that item, or `1` to `9` over a slot | 
| **Craft** (inventory open) | `Click` the result, `Shift` + `Click` to craft as many as possible | 
| **Use Crafting Table, Furnace or Chest** | `Right Click` on it | 
| **Hotbar Selection** | Keys `1` through `9`, or the mouse wheel | 
| **Solid/Texture Toggle** | `L` Key | 
| **Pause Game Menu** | `Escape` | 

---