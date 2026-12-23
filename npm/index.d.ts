type Flags<Names extends string> = { [name in Names]?: boolean };

export interface PluginParams {
  removeDoctype: null;
  removeXMLProcInst: null;
  removeComments: { preservePatterns?: ReadonlyArray<RegExp | string> | false };
  removeDeprecatedAttrs: Flags<'removeUnsafe'>;
  removeMetadata: null;
  removeEditorsNSData: { additionalNamespaces?: ReadonlyArray<string> };
  cleanupAttrs: Flags<'newlines' | 'trim' | 'spaces'>;
  mergeStyles: null;
  inlineStyles: Flags<'onlyMatchedOnce' | 'removeMatchedSelectors'> & {
    useMqs?: ReadonlyArray<string>;
    usePseudos?: ReadonlyArray<string>;
  };
  minifyStyles: Flags<'restructure' | 'forceMediaMerge'> & {
    comments?: string | boolean;
    usage?: boolean | Flags<'force' | 'ids' | 'classes' | 'tags'>;
  };
  cleanupIds: Flags<'remove' | 'minify' | 'force'> & {
    preserve?: string | ReadonlyArray<string>;
    preservePrefixes?: string | ReadonlyArray<string>;
  };
  removeUselessDefs: null;
  cleanupNumericValues: { floatPrecision?: number } & Flags<
    'leadingZero' | 'defaultPx' | 'convertToPx'
  >;
  convertColors: {
    currentColor?: boolean | string | RegExp;
    convertCase?: 'lower' | 'upper' | false;
  } & Flags<'names2hex' | 'rgb2hex' | 'shorthex' | 'shortname'>;
  removeUnknownsAndDefaults: Flags<
    | 'unknownContent'
    | 'unknownAttrs'
    | 'defaultAttrs'
    | 'defaultMarkupDeclarations'
    | 'uselessOverrides'
    | 'keepDataAttrs'
    | 'keepAriaAttrs'
    | 'keepRoleAttr'
  >;
  removeNonInheritableGroupAttrs: null;
  removeUselessStrokeAndFill: Flags<'stroke' | 'fill' | 'removeNone'>;
  cleanupEnableBackground: null;
  removeHiddenElems: Flags<
    | 'isHidden'
    | 'displayNone'
    | 'opacity0'
    | 'circleR0'
    | 'ellipseRX0'
    | 'ellipseRY0'
    | 'rectWidth0'
    | 'rectHeight0'
    | 'patternWidth0'
    | 'patternHeight0'
    | 'imageWidth0'
    | 'imageHeight0'
    | 'pathEmptyD'
    | 'polylineEmptyPoints'
    | 'polygonEmptyPoints'
  >;
  removeEmptyText: Flags<'text' | 'tspan' | 'tref'>;
  convertShapeToPath: { floatPrecision?: number } & Flags<'convertArcs'>;
  convertEllipseToCircle: null;
  moveElemsAttrsToGroup: null;
  moveGroupAttrsToElems: null;
  collapseGroups: null;
  convertPathData: {
    makeArcs?: false | { threshold: number; tolerance: number };
    floatPrecision?: number | false;
    transformPrecision?: number;
  } & Flags<
    | 'applyTransforms'
    | 'applyTransformsStroked'
    | 'straightCurves'
    | 'convertToQ'
    | 'lineShorthands'
    | 'convertToZ'
    | 'curveSmoothShorthands'
    | 'smartArcRounding'
    | 'removeUseless'
    | 'collapseRepeated'
    | 'utilizeAbsolute'
    | 'leadingZero'
    | 'negativeExtraSpace'
    | 'noSpaceAfterFlags'
    | 'forceAbsolutePath'
  >;
  convertTransform: {
    degPrecision?: number;
    floatPrecision?: number;
    transformPrecision?: number;
  } & Flags<
    | 'convertToShorts'
    | 'matrixToTransform'
    | 'shortTranslate'
    | 'shortScale'
    | 'shortRotate'
    | 'removeUseless'
    | 'collapseIntoOne'
    | 'leadingZero'
    | 'negativeExtraSpace'
  >;
  removeEmptyAttrs: null;
  removeEmptyContainers: null;
  mergePaths: { floatPrecision?: number } & Flags<'force' | 'noSpaceAfterFlags'>;
  removeUnusedNS: null;
  sortAttrs: {
    order?: ReadonlyArray<string>;
    xmlnsOrder?: 'front' | 'alphabetical';
  };
  sortDefsChildren: null;
  removeDesc: Flags<'removeAny'>;
}

export type PresetDefaultOverrides = {
  [Name in keyof PluginParams]?: PluginParams[Name] | false;
};

export type PluginConfig =
  | keyof PluginParams
  | 'preset-default'
  | {
      [Name in keyof PluginParams]: { name: Name; params?: PluginParams[Name] };
    }[keyof PluginParams]
  | {
      name: 'preset-default';
      params?: { floatPrecision?: number; overrides?: PresetDefaultOverrides };
    };

export type DataUri = 'base64' | 'enc' | 'unenc';

export interface StringifyOptions {
  indent?: number | string;
  pretty?: boolean;
  useShortTags?: boolean;
  eol?: 'lf' | 'crlf';
  finalNewline?: boolean;
}

export interface Config {
  /** Used in error messages only. */
  path?: string;
  multipass?: boolean;
  floatPrecision?: number;
  plugins?: ReadonlyArray<PluginConfig | null | undefined>;
  js2svg?: StringifyOptions;
  datauri?: DataUri;
}

export interface Output {
  data: string;
}

export declare class SvgoParserError extends Error {
  reason: string;
  line: number;
  column: number;
  source: string;
}

export declare const VERSION: string;

export declare function optimize(input: string, config?: Config): Output;
