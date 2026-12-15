@address-book @development @js-off
Feature: The development server
  As a tester of an app built with the framework mode of the router
  I want to see what the development server adds
  So that I know it shows the details of an error there, and only there

  Scenario: The development server serves the app
    Given I am on homepage
    Then the site should be served by the development server
    And I should see a hydrated page

  Scenario: The development server shows the details of an error
    Given I am on "/failing"
    Then I should be on an error page with the status 500
    And the error page should show "The test app failed on purpose."
    And the page should show the details of the error
