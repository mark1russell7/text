/**
 * The entry `@mark1russell7/text/redact` removes secrets from a text, for an error message or a log line. It is the join of
 * five modules, one for each subject:
 *
 * - `redactSecrets` removes the secrets that you know, in each of their forms.
 * - `redactSecretShapes` removes the tokens of known services and the values with the name of a secret.
 * - `redactValue` does the same in each text of a value.
 * - `redactHomeFolders` removes the name of the user from each home folder.
 * - `redactAddressUsers` removes the user of each address `user@host`.
 */
export { redactAddressUsers } from "./redact-address.ts";
export { ANONYMOUS_HOME_NAMES, findHomeFolders, redactHomeFolders, type HomeFolderMatch, type HomeFolderOptions, type RedactHomeOptions } from "./redact-home.ts";
export { redactSecrets, type Secret } from "./redact-secrets.ts";
export {
  CONTEXT_SHAPES,
  contextShapes,
  findSecretShapes,
  isSecretName,
  LOG_SHAPES,
  redactSecretShapes,
  REFUSE_SHAPES,
  SECRET_SHAPES,
  type RedactShapeOptions,
  type SecretNameOptions,
  type SecretShape,
  type SecretShapeMatch,
} from "./redact-shapes.ts";
export type { RedactOptions } from "./redact-spans.ts";
export { findSecretShapesInValue, redactValue, type RedactValueOptions, type ValueScanOptions, type ValueShapeMatch } from "./redact-value.ts";
