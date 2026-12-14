@address-book @forms
Feature: Forms and actions
  As a tester of an app built with the framework mode of the router
  I want to send the app's forms and read their answers
  So that its actions, their checks, redirects and one-time messages are proven

  Background:
    Given I am a logged in user with the "administrator" user

  @critical
  Scenario: A favorite is marked in the background, at once, before the server answers
    Given I am on "/contacts/ivy-example"
    And the server's answers are held back
    When I start to press "Add to favorites"
    Then the "Remove from favorites" button should be visible
    And the page should be waiting for the server
    When the server's answers come through
    Then I should see "Ivy Example★"
    When I press "Remove from favorites" without leaving the page
    Then the "Add to favorites" button should be visible
    And I should not see "Ivy Example★"

  Scenario: The edit form shows the errors of its checks beside the fields
    Given I am on "/contacts/elm-example/edit"
    When I fill in "Twitter" with "elm_example"
    And I fill in "Avatar URL" with "http://example.com/elm.png"
    And I send the form with "Save"
    Then the server should have refused the form with the status 400
    And the field "Twitter" should show the error "A Twitter handle starts with @."
    And the field "Avatar URL" should show the error "An avatar URL starts with https://."
    And the path should be "/contacts/elm-example/edit"

  Scenario: A saved contact shows its change and a one-time message
    Given I am on "/contacts/elm-example/edit"
    When I fill in "notes" with "Elm has a new note."
    And I send the form with "Save"
    Then the form should have been sent without a full page reload
    And the path should be "/contacts/elm-example"
    And I should see "Elm has a new note."
    And the message "Contact saved." should be shown only once
    When I go to "/contacts/elm-example/edit"
    And I fill in "notes" with "Elm has no handle."
    And I send the form with "Save"
    Then I should see "Elm has no handle."

  Scenario: A new contact is made, named, then deleted after a confirmation
    Given I am on homepage
    When I send the form with "New"
    Then the url should match "/contacts/[a-z0-9]+/edit"
    When I send the form with "Save"
    Then the field "First name" should show the error "Enter a first or a last name."
    When I fill in "First name" with "Pine"
    And I fill in "Last name" with "Example"
    And I send the form with "Save"
    Then I should see "Pine Example"
    Given I will dismiss the next dialog
    When I send the form with "Delete"
    Then the form should not have been sent
    And the last dialog message should be "Please confirm you want to delete this record."
    Given I will accept the next dialog
    When I send the form with "Delete"
    Then the path should be "/"
    And I should see the message "Contact deleted."
    And I should not see "Pine Example"
