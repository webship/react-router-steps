@default-app
Feature: The app of the default template
  As a tester of an app built with the framework mode of the router
  I want the steps of this pack proven on the default template's app as well
  So that they hold for any app, not only the address book

  @critical
  Scenario: The welcome page is rendered on the server and hydrated
    Given I am on homepage
    When I wait for the page to be ready
    Then I should see a hydrated page
    And the page should be rendered on the server
    And the site should be served as a production build
    And there should be no hydration errors
    And I should see "What's next?"

  @js-off
  Scenario: An address no route matches is a 404 page
    Given I am on "/no-such-page"
    Then I should be on a 404 page
    And the error page should show "The requested page could not be found."
    And the page should not show the details of the error
