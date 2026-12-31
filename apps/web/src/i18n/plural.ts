export type Forms = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;
export const forms = (values: Forms): Forms => values;
