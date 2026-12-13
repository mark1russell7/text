---
"@mark1russell7/text": patch
---

`findSecretShapes` makes the copies of each pattern one time, and one test of a copy skips each shape with no match. A text with no token makes no pattern and no list of matches. The matches do not change.
