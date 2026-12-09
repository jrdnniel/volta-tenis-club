const DEFAULT_DATABASE_NAME = 'volta-tenis-club';
const DATABASE_DIRECTIVE = /((?:CREATE DATABASE IF NOT EXISTS|USE)\s+)`volta-tenis-club`/g;

export const applyDatabaseNameToSchema = (schemaSql, databaseName) => {
  const normalizedName = String(databaseName || '').trim();
  if (
    !normalizedName ||
    [...normalizedName].length > 64 ||
    [...normalizedName].some((character) => {
      const codePoint = character.codePointAt(0);
      return codePoint <= 31 || codePoint === 127;
    })
  ) {
    throw new Error('DB_NAME harus berisi nama database MySQL yang valid (maksimal 64 karakter).');
  }

  const quotedName = `\`${normalizedName.replace(/`/g, '``')}\``;
  let replacementCount = 0;
  const configuredSchema = schemaSql.replace(DATABASE_DIRECTIVE, (_match, directive) => {
    replacementCount += 1;
    return `${directive}${quotedName}`;
  });

  if (replacementCount !== 2) {
    throw new Error(
      `Schema database harus memiliki tepat 2 direktif untuk database "${DEFAULT_DATABASE_NAME}".`
    );
  }

  return configuredSchema;
};
