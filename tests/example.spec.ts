import { test, expect } from '@playwright/test';

const URL = 'https://loan-decision.tl-academy.ee/small-loan';

test('app has default state', async ({ page }) => {
  await page.goto(URL);

  await expect(page.getByTestId('id-small-loan-calculator-field-calculate')).toBeEnabled()
  await expect(page.getByTestId('id-small-loan-calculator-field-apply')).toBeDisabled()

  await page.getByTestId('id-image-element-button-image-1').scrollIntoViewIfNeeded()
  await page.getByTestId('id-image-element-button-image-1').click()
  //now scroll happened
  await expect(page.getByTestId('id-small-loan-calculator-field-calculate')).toBeInViewport()
});

test('calculate > apply button enabled > request happened', async ({ page }) => {
  await page.goto(URL);
  //before action we need to init request listener
  const requestPromise = page.waitForRequest('**/api/loan-calc?amount=500&period=12')

  await page.getByTestId('id-small-loan-calculator-field-calculate').click()
  //straight after action
  await requestPromise;
  //check button is enabled now
  await expect(page.getByTestId('id-small-loan-calculator-field-apply')).toBeEnabled()
  //change amount from default  to 1000
  await page.getByTestId('id-small-loan-calculator-field-amount').fill('1000')
  const requestOneKPromise = page.waitForRequest('**/api/loan-calc?amount=1000&period=12')
  await page.getByTestId('id-small-loan-calculator-field-calculate').click()
  await requestOneKPromise;
});

test('login page has default state', async ({ page }) => {
  await page.goto(URL);

  await page.getByTestId('id-small-loan-calculator-field-calculate').click()
  await page.getByTestId('id-small-loan-calculator-field-apply').click()
  //check username password visible
  await expect(page.getByTestId('login-popup-username-input')).toBeVisible()
  await expect(page.getByTestId('login-popup-password-input')).toBeVisible()
  await expect(page.getByTestId('login-popup-continue-button')).toBeVisible()
  //click smart id and check smart id field
  await page.getByTestId('login-popup-tab-smart-id').click()
  await expect(page.getByTestId('login-popup-personal-code-input')).toBeVisible()
  await expect(page.getByTestId('login-popup-continue-button')).toBeVisible()

});
test('default state > calculate with mocked backend > monthly payment shown', async ({ page }) => {
  // mock backend response before navigation
  await page.route('**/api/loan-calc?amount=500&period=12', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ paymentAmountMonthly: 42.8 }),
    })
  })

  await page.goto(URL);

  await page.getByTestId('id-small-loan-calculator-field-calculate').click();

  // mocked value is displayed
  await expect(page.getByTestId('ib-small-loan-calculator-field-monthlyPayment')).toContainText('42.8')
});

test('Calculation fails with invalid amount and mock backend > error is visible ', async ({ page }) => {
  // mock backend response before navigation
  await page.route('**/api/loan-calc?amount=499&period=12', async (route) => {
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      //body: JSON.stringify({ paymentAmountMonthly: 42.8 }),
    })
  })

  await page.goto(URL);
  await page.getByTestId('id-small-loan-calculator-field-amount').fill('499');
  await page.getByTestId('id-small-loan-calculator-field-calculate').click();

  // mocked value is displayed
  await expect(page.getByTestId('id-small-loan-calculator-field-error')).toBeVisible()
});

test('default state > change amount to 1000 > calculate with mocked backend > monthly payment shown ', async ({ page }) => {
  // mock #1 backend response before navigation
  await page.route('**/api/loan-calc?amount=500&period=12', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ paymentAmountMonthly: 42.8 }),
    })
  })

  // mock #2 backend response before navigation
  await page.route('**/api/loan-calc?amount=1000&period=12', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ paymentAmountMonthly: 65.78 }),
    })
  })

  await page.goto(URL);
  await page.getByTestId('id-small-loan-calculator-field-calculate').click();
  await expect(page.getByTestId('ib-small-loan-calculator-field-monthlyPayment')).toContainText('42.8');

  await page.getByTestId('id-small-loan-calculator-field-amount').fill('1000');
  await page.getByTestId('id-small-loan-calculator-field-calculate').click();
  await expect(page.getByTestId('ib-small-loan-calculator-field-monthlyPayment')).toContainText('65.78')
});

test('full flow: loan details > income > decision', async ({ page }) => {
  // mock #1 backend response before navigation
  await page.route('**/api/loan-calc?amount=500&period=12', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ paymentAmountMonthly: 42.8 }),
    })
  })

  // mock #2 backend response before navigation
  await page.route('**/api/decisions', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        "id": "d757631d-cd34-4e98-a747-fe5cb8824048",
        "approved": false,
        "reason": "blacklisted",
        "createdAt": "2026-12-02T13:39:59.325Z"
      }),
    })
  })

  await page.goto(URL);
  await page.getByTestId('id-small-loan-calculator-field-calculate').click();
  await expect(page.getByTestId('ib-small-loan-calculator-field-monthlyPayment')).toContainText('42.8');

  await page.getByTestId('id-small-loan-calculator-field-amount').fill('1000');
  await page.getByTestId('id-small-loan-calculator-field-calculate').click();
  await expect(page.getByTestId('ib-small-loan-calculator-field-monthlyPayment')).toContainText('85.61')

  //id-small-loan-calculator-field-apply
  await page.getByTestId('id-small-loan-calculator-field-apply').click();
  await page.getByTestId('login-popup-tab-smart-id').click();
  await page.getByTestId('login-popup-personal-code-input').fill('38001010003')
  await page.getByTestId('login-popup-continue-button').click();
  await page.getByTestId('final-page-continue-button').click();
  await page.getByTestId('income-page-input').fill('5000') //
  await page.getByTestId('income-page-submit-button').click();


  await expect(page.getByTestId('decision-page-title')).toContainText('Loan declined')
  await expect(page.getByTestId('decision-page-text')).toBeVisible()

});

test('full flow: loan details > income > decision >approved', async ({ page }) => {
  // mock #1 backend response before navigation
  await page.route('**/api/loan-calc?amount=500&period=12', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ paymentAmountMonthly: 42.8 }),
    })
  })

  // mock #2 backend response before navigation
  await page.route('**/api/decisions', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        "id": "83df9527-139a-4ddd-8bfe-73c1973faab3",
        "approved": true,
        "reason": "approved",
        "createdAt": "2026-12-02T13:59:54.722Z"
      }),
    })
  })

  await page.goto(URL);
  await page.getByTestId('id-small-loan-calculator-field-calculate').click();
  await expect(page.getByTestId('ib-small-loan-calculator-field-monthlyPayment')).toContainText('42.8');

  await page.getByTestId('id-small-loan-calculator-field-amount').fill('1000');
  await page.getByTestId('id-small-loan-calculator-field-calculate').click();
  await expect(page.getByTestId('ib-small-loan-calculator-field-monthlyPayment')).toContainText('85.61')

  //id-small-loan-calculator-field-apply
  await page.getByTestId('id-small-loan-calculator-field-apply').click();
  await page.getByTestId('login-popup-tab-smart-id').click();
  await page.getByTestId('login-popup-personal-code-input').fill('39001010001')
  await page.getByTestId('login-popup-continue-button').click();
  await page.getByTestId('final-page-continue-button').click();
  await page.getByTestId('income-page-input').fill('6000') //
  await page.getByTestId('income-page-submit-button').click();


  await expect(page.getByTestId('decision-page-title')).toContainText('Loan approved')
  await expect(page.getByTestId('decision-page-text')).toBeVisible()

});

test('move amount slider to the middle > amount greater than default', async ({page}) => {
  await page.goto(URL);

  const amountInput = page.getByTestId('id-small-loan-calculator-field-amount')
  const amountSlider = page.getByTestId('id-small-loan-calculator-field-amount-slider')

  // default state
  const defaultAmount: string = await amountInput.inputValue()
  expect(defaultAmount).toEqual('500')

  // slider dimensions
  const box = await amountSlider.boundingBox()
  // box may be null
  if (!box) throw new Error('Amount slider is not visible')
  // let's click in the middle of the slider
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x, box.y + box.height / 2)
  await page.mouse.up()

  await page.pause()

  // amount should increase compared to default

});