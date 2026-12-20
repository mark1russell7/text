---
"@mark1russell7/text": patch
---

`SecretShape` has a new optional field `anchors`, and each shape of `SECRET_SHAPES` sets it. Each match of a pattern holds one of the anchors of its shape, for example `ghp_`. Thus a filter can skip a text with no anchor before the patterns run. PATCH: a new optional field before 1.0.0.
