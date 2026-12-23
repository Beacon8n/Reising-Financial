# VoiceOver check (by hand, about 5 minutes)

Automated tests cannot drive VoiceOver. Use made-up answers.

Mac: open the form in Safari, press Command+F5 to turn VoiceOver on.
iPhone: Settings > Accessibility > VoiceOver, or triple-click the side button.

1. Welcome screen: the heading "Welcome", the paragraph, and the "Preview only"
   notice are read. "Get started" is announced as a button.
2. After Get started: focus lands in "What is your full name?" and the label is read.
3. Date of birth: the label is read. The Show button is announced as
   "Show What is your date of birth?, toggle button".
4. Press Next with the name empty: "Response required" is read aloud and focus
   moves to the first field with a problem.
5. A Yes / No screen: the question is read, then "Yes, radio button, 1 of 2".
   Choosing with the keyboard does not jump ahead until Enter or Next.
6. An amount screen (for example base salary): the question is read for the
   amount box, and "Not sure" is announced as a checkbox for that question.
7. Children screen: "Child 1" is read, "Add another child" and "Remove this
   child" are buttons, and the "Remove this child?" confirmation is announced.
8. Budget bar: announced as a button, "collapsed" / "expanded". When open, the
   totals can be read line by line. Escape closes it.
9. Progress bar: announced as "Progress" with a percent.

Note anything that is skipped, read twice, or read in a confusing order.
