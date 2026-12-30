---
"@mark1russell7/text": minor
---

The entry `./redact` finds secrets that it left in clear. This is a MINOR version, because some outputs change and there are new exports.

- `SECRET_SHAPES` knows the new installation token of GitHub (`ghs_APPID_JWT`), the prefixes `xapp-`, `xwfp-` and `xoxe.xoxp-` of Slack, and a Bearer value in a URL. A token can start directly after an escape, for example `\n`, `%3D` or a color code.
- `CONTEXT_SHAPES` knows more names of secrets, for example `DB_PASS`, `GH_PAT`, `JWT`, `deploy_key` and `TOKEN_2`. It reads values in JSON inside JSON, lists, objects and YAML blocks. It has the new shapes `cookie`, `sshpass-password` and `client-password`.
- `REFUSE_SHAPES` has the same new names, values and shapes. Thus a check that refuses a text can refuse a saved command that passed before, for example one with a `Cookie` header.
- The full credential of an `Authorization` header goes, also with parameters or an unknown scheme.
- `contextShapes({ names })` and `isSecretName(name, { names })` take more names of secrets. `LOG_SHAPES` is `SECRET_SHAPES` and `CONTEXT_SHAPES` together.
- `redactSecrets` also removes the forms of the `href` of a `URL`, of a JSON string and of Base64url, and a secret in the Base64 form of a longer text.
- `redactValue(value, { mark, shapes, secrets, skipKeys })` gives a copy of a value with no secret in its texts and keys. `Printer.json` uses it, so its output is always JSON.
- `createPrinter` has the option `shapes`. `Printer.error` also writes the causes of an error and the errors of an `AggregateError`.
- `errorMessage` gives the name of an error with an empty message.
