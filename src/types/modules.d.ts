declare module 'delta-e' {
  type LabColor = { L: number; A: number; B: number };
  const DeltaE: {
    getDeltaE00(a: LabColor, b: LabColor): number;
  };
  export default DeltaE;
}

// color-convert@2 ships no types; declare only the conversions we use.
declare module 'color-convert' {
  type Triple = [number, number, number];
  const convert: {
    hex: {
      lab(hex: string): Triple;
      rgb(hex: string): Triple;
    };
    rgb: {
      lab(rgb: Triple): Triple;
    };
  };
  export default convert;
}
