import { PixelSprite } from "../components/PixelArt";
import type { GameId } from "./engine";

/** 8x8 pixel icons for the arcade menu cards. */
const ICONS: Record<GameId, { rows: string[]; palette: Record<string, string> }> = {
  star: {
    rows: ["...Y....", "...Y....", ".YYYYY..", "YYYYYYYY", ".YYYYYY.", ".YY..YY.", "YY....YY", "........"],
    palette: { Y: "#FFE9A8" },
  },
  fishing: {
    rows: ["........", "..OOOO..", ".OOOEOO.", "OOOOOOOO", ".OOOOOO.", "..OOOO..", "........", "........"],
    palette: { O: "#F3C969", E: "#24153B" },
  },
  runner: {
    rows: ["..HHHH..", ".HHHHHH.", ".HSSSSH.", ".SKSSKS.", ".SSSSSS.", ".SSRRSS.", "..BBBB..", "..DDDD.."],
    palette: { H: "#E8B4CB", S: "#F3D5C4", K: "#24153B", R: "#E88CA8", B: "#6E55A0", D: "#3B2358" },
  },
  gem: {
    rows: ["..WWWW..", ".GGGGGG.", "GGGWGGGG", "GGGGGGGG", ".DDDDDD.", "..DDDD..", "...DD...", "........"],
    palette: { G: "#D3C2EE", W: "#FBF7FE", D: "#6E55A0" },
  },
  snake: {
    rows: ["...KK...", ".YYYYYY.", "YWWWWWWY", "YWWWWWWY", "YWWWWWWY", ".YYYYYY.", "..YYYY..", "........"],
    palette: { Y: "#F3C969", W: "#FFF6D6", K: "#8B6B5A" },
  },
  breaker: {
    rows: ["PPPPPPPP", "BBBBBBBB", "........", "...W....", "........", "........", "DDDDDDDD", "........"],
    palette: { P: "#E8B4CB", B: "#8FB8E8", W: "#FFFFFF", D: "#D3C2EE" },
  },
  mole: {
    rows: ["..BBBB..", ".BBBBBB.", "BBKBBKBB", "BBBBBBBB", "BBBNNBBB", "BBBTTBBB", ".BBBBBB.", "........"],
    palette: { B: "#8B6B5A", K: "#24153B", N: "#E8B4CB", T: "#FBF7FE" },
  },
};

export function GameIcon({ id, size = 34 }: { id: GameId; size?: number }) {
  const icon = ICONS[id];
  return <PixelSprite size={size} label={id} rows={icon.rows} palette={icon.palette} />;
}
