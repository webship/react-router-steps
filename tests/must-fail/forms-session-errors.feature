@must-fail
Feature: Assertions that must fail: forms, the session and the error pages
  Each scenario asserts something that is not true on the test app. Its steps before the last one
  pass; the last one must fail, with the message its description announces and a hint.

  Scenario: The wrong error beside a field
    Fails with: Expected the field "Username:" to show the error "Enter your password."
    Given I am an anonymous user
    And I am on "/login"
    When I send the form with "Log in"
    Then the field "Username:" should show the error "Enter your password."

  Scenario: The wrong status of a refused form
    Fails with: Expected the server to refuse the form with the status 422, but it answered 400
    Given I am an anonymous user
    And I am on "/login"
    When I send the form with "Log in"
    Then the server should have refused the form with the status 422

  Scenario: A message the page does not show
    Fails with: Expected the message "Contact saved."
    Given I am on homepage
    Then I should see the message "Contact saved."

  Scenario: A login with a wrong password taken for a login
    Fails with: Expected to be logged in as "editor" (Editor), but the page says "Log in"
    When I log in with the username "editor" and the password "not-the-password"
    Then I should be logged in as "editor"

  Scenario: An account that is not in the users registry
    Fails with: The user "nobody" is not in the users registry
    Given I am a logged in user with the "nobody" user

  Scenario: The wrong address to come back to
    Fails with: Expected the login form to send back to "/about", but it sends back to "/contacts/ivy-example/edit"
    Given I am an anonymous user
    And I am on "/contacts/ivy-example/edit"
    Then the login form should send me back to "/about"

  @js-off
  Scenario: A 404 page taken for a 500 page
    Fails with: Expected an error page with the status 500, but it has the status 404
    Given I am on "/no-such-page"
    Then I should be on an error page with the status 500

  @js-off
  Scenario: Details of an error a production build hides
    Fails with: Expected the error page to show the details of the error (its stack trace), but it shows none
    Given I am on "/failing"
    Then the page should show the details of the error

  @js-off
  Scenario: The wrong route for an error boundary
    Fails with: Expected the error to be caught by the "routes/contact" route, but it was caught by "root"
    Given I am on "/no-such-page"
    Then the error should have been caught by the "routes/contact" route

  Scenario: A page that is no error page
    Fails with: Expected a 404 page, but https://reactroutersteps.ddev.site/ has the status 200
    Given I am on homepage
    Then I should be on a 404 page
