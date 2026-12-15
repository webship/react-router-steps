@address-book @session
Feature: The login and the session
  As a tester of an app built with the framework mode of the router
  I want to log in and out with the accounts of the build
  So that the pages that need an account are proven with one and without

  @critical
  Scenario: An account logs in through the login form and out again
    When I log in as "administrator" with the login form
    Then I should be logged in as "administrator"
    When I log out
    Then I should not be logged in
    And I should see the login form

  Scenario: An account's session is taken over by a later scenario
    Given I am a logged in user with the "editor" user
    Then I should be logged in as "editor"
    And I should not see the login form

  Scenario: A wrong password is refused with a one-time message
    When I log in with the username "editor" and the password "not-the-password"
    Then I should see the login form
    And I should see the message "Invalid username/password"
    And I should not be logged in

  Scenario: An empty login form is refused by the action's checks
    Given I am an anonymous user
    And I am on "/login"
    When I send the form with "Log in"
    Then the server should have refused the form with the status 400
    And the field "Username:" should show the error "Enter your username."
    And the field "Password:" should show the error "Enter your password."
    And the form should have been sent without a full page reload

  Scenario: A page that needs an account sends a visitor to the login form and back
    Given I am an anonymous user
    And I am on "/contacts/ivy-example/edit"
    Then I should see the login form
    And the login form should send me back to "/contacts/ivy-example/edit"
    When I fill in the login form as "editor"
    And I send the form with "Log in"
    Then the path should be "/contacts/ivy-example/edit"
    And I should be logged in as "editor"
