import { rect, Skia } from "@shopify/react-native-skia";
import { useMemo } from "react";
import { Images } from "../hooks/images";

export type Ball = { pos: Point, vel: Point, radius: number, squish: number };
export type World = { width: number, height: number, grid: Tile[][] };
export type TileProto = { image: string, wall: boolean, deadly: boolean, bouncy: boolean };
export type Tile = { proto: TileProto, sector: string, triggers: string, active: boolean };
export type TileProtoAtlas = { [id: string]: TileProto }

const tile = { image: "tile", wall: false, deadly: false, bouncy: false };
const wall = { image: "wall", wall: true, deadly: false, bouncy: false };

const tileProtoAtlas: TileProtoAtlas = {
  "0": tile,
  "1": wall,
  "s": tile,
  "e": tile,
} as const;

export function makeWorld(...rows: string[]): World {
  let width = 0;
  const grid: Tile[][] = [];
  const height = rows.length;
  for (const literal of rows) {
    if (width < literal.length) width = literal.length;
    const row: Tile[] = [];
    grid.push(row);
    for (const id of literal) {
      const proto = tileProtoAtlas[id] ?? wall;
      row.push({ proto, sector: "", triggers: "", active: false });
    }
  }

  return { width, height, grid };
}

export type Point = { x: number, y: number };

export function point(x: number, y: number): Point {
  return { x, y };
}

export function pFloor(p: Point): Point {
  let { x, y } = p;
  x = Math.floor(x);
  y = Math.floor(y);
  return { x, y };
}

export function pAdd(u: Point, v: Point): Point {
  const x = u.x + v.x;
  const y = u.y + v.y;
  return { x, y };
}

export function pSub(u: Point, v: Point): Point {
  const x = u.x - v.x;
  const y = u.y - v.y;
  return { x, y };
}

export function pScale(p: Point, k: number): Point {
  const x = k * p.x;
  const y = k * p.y
  return { x, y };
}

export function pSign(p: Point): Point {
  let { x, y } = p;
  x = Math.sign(x);
  y = Math.sign(y);
  return { x, y };
}

export function pToGrid(p: Point) {
  return pFloor(pAdd(p, { x: 0.5, y: 0.5 }));
}

export function pToLocal(p: Point) {
  return pSub(p, pToGrid(p));
}

export function pLattice(radius: number) {
  const ps: Point[] = [];
  for (let x of [-1, +1]) {
    for (let y of [-1, +1]) {
      x *= radius;
      y *= radius;
      ps.push({ x, y });
    }
  }
  return ps;
}

export function pLen(p: Point) {
  return Math.sqrt(p.x * p.x + p.y * p.y);
}

export function pNorm(p: Point) {
  const len = pLen(p);
  const k = len > 1e-6 ? 1 / len : 0;
  return pScale(p, k);
}

export function pDot(u: Point, v: Point) {
  return u.x * v.x + u.y * v.y;
}

export function pReflect(i: Point, n: Point) {
  const nn = pNorm(n);
  const k = 2 * pDot(i, nn);
  return pSub(i, pScale(nn, k));
}

export function getTileAt(world: World, p: Point): Tile | undefined {
  const g = pToGrid(p);
  if (g.x < 0 || g.x >= world.width) return;
  if (g.y < 0 || g.y >= world.height) return;
  return world.grid[g.y][g.x];
}

export function getBumped(world: World, ball: Ball): Point[] {
  const normals = [];
  const g = pToGrid(ball.pos);
  const l = pToLocal(ball.pos);
  const sign = pSign(ball.vel);
  const radiusCont = 0.5 - ball.radius;
  /* Y axis edge check */
  if (sign.x * l.x > radiusCont) {
    const p = point(g.x + sign.x, g.y);
    const tile = getTileAt(world, p);
    if (tile?.proto.wall) {
      const dist = ball.pos.x - p.x + sign.x * 0.5;
      normals.push(point(dist, 0));
    }
  }
  /* X axis edge check */
  if (sign.y * l.y > radiusCont) {
    const p = point(g.x, g.y + sign.y);
    const tile = getTileAt(world, p);
    if (tile?.proto.wall) {
      console.log(ball.pos.y, sign.y, p.y)
      const dist = ball.pos.y - p.y + sign.y * 0.5;
      normals.push(point(0, dist));
    }
  }
  /* finally check vertices (corners) + add bias for edge checks */
  for (const v of pLattice(0.5)) {
    const d = pSub(l, v);
    /* if ball overlaps vertex */
    if (pLen(d) < ball.radius) {
      const p = pAdd(g, pScale(v, 2));
      const cornerTile = getTileAt(world, p);
      const xAdjTile = getTileAt(world, point(p.x, g.y));
      const yAdjTile = getTileAt(world, point(g.x, p.y));
      const isRightAngle = cornerTile?.proto.wall &&
        !xAdjTile?.proto.wall && !yAdjTile?.proto.wall;
      if (isRightAngle) normals.push(d);
    }
  }

  return normals;
}

export function useWorldImage(world: World, images: Images, tileSize: number, exclude: boolean) {
  const image = useMemo(() => {
    const surface = Skia.Surface.Make(world.width * tileSize, world.height * tileSize);
    if (!surface) return;
    const canvas = surface.getCanvas();
    const paint = Skia.Paint();
    for (let y = 0; y < world.grid.length; y++) {
      const row = world.grid[y];
      const yView = y * tileSize;
      for (let x = 0; x < row.length; x++) {
        const tile = row[x];
        const xView = x * tileSize;
        const tileImage = images[tile.proto.image];
        if (!tileImage) continue;
        const srcRect = rect(0, 0, tileSize, tileSize);
        const dstRect = rect(xView, yView, tileSize, tileSize);
        if (!tile.proto.wall && exclude) continue;
        canvas.drawImageRect(tileImage, srcRect, dstRect, paint);
      }
    }
    surface.flush();
    const snapshot = surface.makeImageSnapshot();
    surface.dispose()
    return snapshot;
  }, [world, images, tileSize, exclude]);

  return image;
}
