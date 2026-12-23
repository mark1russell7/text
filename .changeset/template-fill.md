---
"@mark1russell7/text": patch
---

The new entry `./template` has `fillTemplate` and `templateVariables`. `fillTemplate` fills each variable `${name}` or `${name:format}` of a template from a record or a function, in one pass. A variable with no value stays as it is. It replaces the link filler of the views of an OpenTelemetry sink. The level is PATCH: before 1.0.0, a new export raises PATCH.
