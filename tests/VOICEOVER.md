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


Sections 4 to 9 and the final screens (added in Phase 2). **Not yet checked
with VoiceOver by a person.** The automated accessibility and keyboard tests
pass, but they cannot hear what VoiceOver says.

10. "Which of these do you have?" screens: each choice is read as a checkbox.
    Choosing "None" unticks the others, and that change is noticeable.
11. An account, policy or debt screen: the heading (for example "Your life
    insurance") is read, then "Policy 1". "Add another policy" and "Remove this
    policy" are buttons.
12. "Who is insured?": read as a group of checkboxes with the family's names.
13. "How often is it paid?" appears after a premium is typed. Check that
    VoiceOver finds it without going back.
14. Auto loan or lease: after choosing "Lease", the rate and balance questions
    are gone and are not read.
15. Screens where the field is only "Monthly amount" (alimony or child support,
    security, property services, memberships): check that the heading above it
    is read, so it is clear what the amount is for.
16. Review screen: focus lands on "Review your answers". Section names are
    headings. Each Edit button is read with its screen, for example "Edit: Your
    mortgage". Birth dates are read as "Hidden" until Show is pressed.
17. After Edit: a "Back to review" button follows Back and Next. Pressing it
    returns to the review with focus on the same Edit button.
18. "To go over when we meet" and "Monthly budget" are read as lists of lines.
19. "What to bring": focus lands on the heading and the list is read item by
    item. The last button is "Finish".
20. Closing screen: "You've reached the end." is read, then "Start over".

Note anything that is skipped, read twice, or read in a confusing order.
