export declare const bodySettingKeys: readonly string[];
export declare const settingKinds: Readonly<Record<string, readonly string[]>>;
export declare const settingEnums: Readonly<Record<string, readonly (string | number)[]>>;
export declare const olderSettingWords: Readonly<Record<string, readonly string[]>>;
export declare const sameSettingWords: ReadonlyMap<string, string>;
export declare function checkShapeSettingWords(params: Record<string, unknown>): void;
