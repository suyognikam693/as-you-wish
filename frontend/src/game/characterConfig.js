// Character model configuration. To use your own Blender character:
//   1. export it to .glb (see README)  2. save it as public/models/characters/default.glb
// If the file does not exist the game automatically falls back to a capsule.
// Set `url: null` to always use the capsule.
export const CHARACTER = {
  url: import.meta.env.VITE_CHARACTER_URL ?? '/models/characters/default.glb',
  scale: 1,        // uniform scale (the player capsule is 1.6 units tall)
  yOffset: 0,      // lift/lower the model so its feet are at y=0
  rotationY: 0,    // set to Math.PI if your model faces -Z instead of +Z
  // Optional animation clip names (case-insensitive, substring match). Missing clips are simply skipped.
  animations: { idle: ['idle'], run: ['run', 'walk'], jump: ['jump', 'fall', 'air'] },};

export const colorFromId = (id) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
  return `hsl(${h}, 75%, 55%)`;
};
