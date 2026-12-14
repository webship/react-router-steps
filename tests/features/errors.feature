@address-book @errors @js-off
Feature: The error pages
  As a tester of an app built with the framework mode of the router
  I want the error pages of the app proven
  So that a missing page, a missing record and a failure each get the right page and status, with no details leaked

  @critical
  Scenario: An address no route matches is a 404 page
    Given I am on "/no-such-page"
    Then I should be on a 404 page
    And the response status code should be 404
    And the error page should show "The requested page could not be found."
    And the error should have been caught by the "root" route

  Scenario: A contact that is not there is a 404 page from its loader
    Given I am on "/contacts/no-such-contact"
    Then I should be on a 404 page
    And the error page should show "404"

  Scenario: A loader that fails is a 500 page with no details in production
    Given I am on "/failing"
    Then I should be on an error page with the status 500
    And the response status code should be 500
    And the error page should show "Oops!"
    And the error page should show "An unexpected error occurred."
    And the page should not show the details of the error
