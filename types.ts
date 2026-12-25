export type Vector3 = { x: number; y: number; z: number };

export enum FacePosition {
  Top = 'top',
  Bottom = 'bottom',
  Left = 'left',
  Right = 'right',
  Front = 'front',
  Back = 'back',
}

export interface ColorData {
  r: number;
  g: number;
  b: number;
  a: number;
  name?: string;
}

export interface Sticker {
  face: FacePosition;
  color: ColorData;
  originalNormal: Vector3; // The normal vector when rotation is 0,0,0
}

export interface Cubie {
  id: number;
  x: number; // -1, 0, 1
  y: number; // -1, 0, 1
  z: number; // -1, 0, 1
  stickers: Sticker[];
}

export type Axis = 'x' | 'y' | 'z';
export type Direction = 1 | -1;

export const DEFAULT_COLORS: Record<FacePosition, ColorData> = {
  [FacePosition.Top]: { r: 255, g: 255, b: 255, a: 0.9 }, // White
  [FacePosition.Bottom]: { r: 255, g: 255, b: 0, a: 0.9 }, // Yellow
  [FacePosition.Left]: { r: 255, g: 165, b: 0, a: 0.9 }, // Orange
  [FacePosition.Right]: { r: 255, g: 0, b: 0, a: 0.9 }, // Red
  [FacePosition.Front]: { r: 0, g: 255, b: 0, a: 0.9 }, // Green
  [FacePosition.Back]: { r: 0, g: 0, b: 255, a: 0.9 }, // Blue
};
