export interface AssetManifest {
  version: number;
  skylight: { x: number; y: number; w: number; h: number };
  mecha: { frameW: number; frameH: number; footAnchorY: number; classes: string[] };
  weldingArm: { frames: number; frameW: number; frameH: number };
  cargoDrone: { frames: number; frameW: number; frameH: number };
  thrusterFlame: { frames: number; frameW: number; frameH: number };
  airdropDrone: { frames: number; frameW: number; frameH: number };
  conveyorParts: { frames: number; frameW: number; frameH: number };
  engineerBots: { frames: number; frameW: number; frameH: number; names: string[] };
}

export interface LoadedAssets {
  manifest: AssetManifest;
  sky: HTMLImageElement;
  interior: HTMLImageElement;
  doorLeft: HTMLImageElement;
  doorRight: HTMLImageElement;
  weldingArm: HTMLImageElement;
  cargoDrone: HTMLImageElement;
  airdropDrone: HTMLImageElement;
  conveyorParts: HTMLImageElement;
  thrusterFlame: HTMLImageElement;
  engineerBots: Record<string, HTMLImageElement>;
  mechaStages: HTMLImageElement[][]; // [classId][0..5]
  mechaPortraits: HTMLImageElement[];
  alloyIcon: HTMLImageElement;
  blueprintIcon: HTMLImageElement;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export async function preloadAllAssets(onProgress?: (pct: number) => void): Promise<LoadedAssets> {
  const res = await fetch('./assets/manifest.json');
  const manifest = (await res.json()) as AssetManifest;

  const jobs: Array<{ key: string; src: string }> = [
    { key: 'sky', src: './assets/bg/hangar_sky.png' },
    { key: 'interior', src: './assets/bg/hangar_interior.png' },
    { key: 'doorLeft', src: './assets/bg/roof_door_left.png' },
    { key: 'doorRight', src: './assets/bg/roof_door_right.png' },
    { key: 'weldingArm', src: './assets/sprites/welding_arm_sheet.png' },
    { key: 'cargoDrone', src: './assets/sprites/cargo_drone_sheet.png' },
    { key: 'airdropDrone', src: './assets/sprites/airdrop_drone_sheet.png' },
    { key: 'conveyorParts', src: './assets/sprites/conveyor_parts_sheet.png' },
    { key: 'thrusterFlame', src: './assets/sprites/thruster_flame_sheet.png' },
    { key: 'bot_sparky', src: './assets/sprites/bot_sparky.png' },
    { key: 'bot_magneto', src: './assets/sprites/bot_magneto.png' },
    { key: 'bot_vulcan', src: './assets/sprites/bot_vulcan.png' },
    { key: 'alloyIcon', src: './assets/ui/icon_alloy.png' },
    { key: 'blueprintIcon', src: './assets/ui/icon_blueprint.png' },
  ];

  const classes = manifest.mecha.classes;
  for (let c = 0; c < classes.length; c++) {
    jobs.push({ key: `portrait_${c}`, src: `./assets/mechas/portrait_${c}_${classes[c]}.png` });
    for (let s = 0; s < 6; s++) {
      jobs.push({ key: `mecha_${c}_${s}`, src: `./assets/mechas/class_${c}_stage_${s}.png` });
    }
  }

  let loaded = 0;
  const total = jobs.length;
  const map: Record<string, HTMLImageElement> = {};

  await Promise.all(
    jobs.map(async (job) => {
      const img = await loadImage(job.src);
      map[job.key] = img;
      loaded++;
      if (onProgress) onProgress(Math.round((loaded / total) * 100));
    })
  );

  const mechaStages: HTMLImageElement[][] = [];
  const mechaPortraits: HTMLImageElement[] = [];
  for (let c = 0; c < classes.length; c++) {
    mechaPortraits.push(map[`portrait_${c}`]);
    const stages: HTMLImageElement[] = [];
    for (let s = 0; s < 6; s++) {
      stages.push(map[`mecha_${c}_${s}`]);
    }
    mechaStages.push(stages);
  }

  return {
    manifest,
    sky: map.sky,
    interior: map.interior,
    doorLeft: map.doorLeft,
    doorRight: map.doorRight,
    weldingArm: map.weldingArm,
    cargoDrone: map.cargoDrone,
    airdropDrone: map.airdropDrone,
    conveyorParts: map.conveyorParts,
    thrusterFlame: map.thrusterFlame,
    engineerBots: {
      sparky: map.bot_sparky,
      magneto: map.bot_magneto,
      vulcan: map.bot_vulcan,
    },
    mechaStages,
    mechaPortraits,
    alloyIcon: map.alloyIcon,
    blueprintIcon: map.blueprintIcon,
  };
}
