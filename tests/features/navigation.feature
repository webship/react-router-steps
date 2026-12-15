@address-book @navigation
Feature: Moving between the pages of the app
  As a tester of an app built with the framework mode of the router
  I want to follow links and go back on the client
  So that only the data of a new page is loaded, and the links say where I am

  @critical
  Scenario: A link of the sidebar opens a contact without a full page reload
    Given I am on homepage
    When I click the link "Ivy Example" without a full page reload
    Then the path should be "/contacts/ivy-example"
    And I should see "Ivy keeps the garden."
    And the link "Ivy Example" should be marked as the current page
    And the link "Oak Example" should not be marked as the current page
    And the last change of the address should add a history entry

  Scenario: Going back shows the earlier contact on the client
    Given I am on "/contacts/ivy-example"
    When I click the link "Oak Example" without a full page reload
    And I go back without a full page reload
    Then the path should be "/contacts/ivy-example"
    And the link "Ivy Example" should be marked as the current page

  Scenario: A link is pending and the page shows its loading state while the server answers
    Given I am on "/contacts/ivy-example"
    And the server's answers are held back
    When I start to follow the link "Elm Example"
    Then the link "Elm Example" should be pending
    And the page should be waiting for the server
    And the "#detail" part of the page should show its loading state
    When the server's answers come through
    Then the link "Elm Example" should not be pending
    And no part of the page should show its loading state
    And the link "Elm Example" should be marked as the current page
    And I should see "Elm has no handle."

  Scenario: The search box keeps the address in step without filling the history
    Given I am on homepage
    When I type "e" into the field "Search contacts"
    Then current url should have the "q" parameter with the "e" value
    And the last change of the address should add a history entry
    When I type "xample" into the field "Search contacts"
    Then current url should have the "q" parameter with the "example" value
    And the last change of the address should replace the history entry
    And I should see 3 "#sidebar nav li" elements
    And I should see "Oak Example"

  Scenario: A search opened from its address fills in the search box
    Given I am on "/?q=ivy"
    When I wait for the page to be ready
    Then "#q" should have value "ivy"
    And I should see 1 "#sidebar nav li" elements
