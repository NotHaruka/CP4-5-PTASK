// Both menus use the same monthly prices in Philippine pesos.
(() => {
  const plans = [
    { name: "Student", price: 199 },
    { name: "Pro", price: 499 },
    { name: "Business", price: 1499 }
  ];
  const pesos = amount => "₱" + amount.toLocaleString("en-PH");
  const storageKey = "buildmate-preferred-plan";
  const trigger = document.querySelector("#subscriptionButton");
  const dialog = document.createElement("dialog");
  dialog.id = "planDialog";
  dialog.className = "print-panel plan-dialog";
  dialog.setAttribute("aria-labelledby", "planTitle");
  dialog.setAttribute("aria-describedby", "planNote");
  dialog.innerHTML = `
    <div class="panel-banner">
      <div>
        <span class="panel-label">★ Subscription demo</span>
        <h2 id="planTitle" tabindex="-1">Monthly Plans</h2>
      </div>
      <img src="assets/mascot/celebrate.svg" alt="">
      <button class="panel-close" type="button" aria-label="Close subscriptions">×</button>
    </div>
    <div class="panel-content">
      <p id="planNote">Choose a plan to try checkout. No real charges or subscriptions.</p>
      <div id="planChoices">
        <div class="plan-list"></div>
        <div class="plan-footer">
          <span role="status"></span>
          <button type="button" class="auth-text-button">Clear preference</button>
        </div>
        <button type="button" class="panel-action" id="startCheckout" data-sound="open" disabled>
          Demo checkout <span aria-hidden="true">→</span>
        </button>
      </div>
      <div id="demoCheckout" hidden>
        <div class="order-line"><strong id="orderPlan"></strong><span id="orderPrice"></span></div>
        <fieldset class="payment-methods">
          <legend>Payment method</legend>
          <label><input type="radio" name="method" value="GCash" checked> GCash</label>
          <label><input type="radio" name="method" value="Google Pay"> Google Pay</label>
          <label><input type="radio" name="method" value="Bank transfer"> Bank transfer</label>
          <label><input type="radio" name="method" value="Card"> Credit / debit card</label>
        </fieldset>
        <div class="payment-options" id="bankOptions" hidden>
          <label>Bank
            <select id="demoBank">
              <option>Any bank</option><option>BDO</option><option>BPI</option>
              <option>Landbank</option><option>Metrobank</option><option>UnionBank</option>
              <option>Maya Bank</option><option>Other bank</option>
            </select>
          </label>
        </div>
        <div class="payment-options" id="cardOptions" hidden>
          <label>Card type
            <select id="demoCard"><option>Credit</option><option>Debit</option></select>
          </label>
          <label>Network
            <select id="demoNetwork">
              <option>Visa</option><option>Mastercard</option><option>American Express</option>
              <option>JCB</option><option>UnionPay</option><option>Other</option>
            </select>
          </label>
        </div>
        <button type="button" class="panel-action" id="simulatePayment" data-sound="success"></button>
        <button type="button" class="auth-text-button" id="cancelCheckout" data-sound="close">Cancel and return to plans</button>
      </div>
      <div id="demoReceipt" hidden>
        <dl class="demo-ticket">
          <dt>Plan</dt><dd id="receiptPlan"></dd>
          <dt>Method</dt><dd id="receiptMethod"></dd>
          <dt>Demo amount</dt><dd id="receiptPrice"></dd>
          <dt>Actual charge</dt><dd>₱0</dd>
        </dl>
        <button type="button" class="panel-action" id="finishDemo">Back to plans <span aria-hidden="true">→</span></button>
      </div>
    </div>`;
  document.querySelector("#sidebar").append(dialog);

  const find = selector => dialog.querySelector(selector);
  const list = find(".plan-list");
  const status = find('[role="status"]');
  const clear = find(".plan-footer button");
  const start = find("#startCheckout");
  const choices = find("#planChoices");
  const checkout = find("#demoCheckout");
  const receipt = find("#demoReceipt");
  let selectedPlan;

  for (const plan of plans) {
    const button = document.createElement("button");
    button.type = "button";
    button.value = plan.name;
    button.innerHTML = `
      <strong>${plan.name}</strong>
      <span>${pesos(plan.price)} <small>/ month</small></span>`;
    button.addEventListener("click", () => savePreference(plan.name));
    list.append(button);
  }

  function showPreference(name) {
    selectedPlan = plans.find(plan => plan.name === name);
    for (const button of list.children) {
      button.setAttribute("aria-pressed", String(button.value === selectedPlan?.name));
    }
    status.textContent = selectedPlan ? "Saved preference · " + selectedPlan.name : "No plan selected";
    clear.hidden = !selectedPlan;
    start.disabled = !selectedPlan;
  }

  function savePreference(name) {
    showPreference(name);
    try {
      if (name) localStorage.setItem(storageKey, name);
      else localStorage.removeItem(storageKey);
    } catch {
      status.textContent = "This browser couldn’t save your change.";
    }
  }

  function showStep(step, title, note) {
    choices.hidden = step !== choices;
    checkout.hidden = step !== checkout;
    receipt.hidden = step !== receipt;
    find("#planTitle").textContent = title;
    find("#planNote").textContent = note;
    dialog.scrollTop = 0;
  }

  function showPlans() {
    showStep(choices, "Monthly Plans", "Choose a plan to try checkout. No real charges or subscriptions.");
    (list.querySelector('[aria-pressed="true"]') || list.firstElementChild).focus();
  }

  trigger.addEventListener("click", () => {
    let saved = null;
    try { saved = localStorage.getItem(storageKey); } catch {}
    showPreference(saved);
    dialog.showModal();
    showPlans();
  });
  clear.addEventListener("click", () => {
    list.firstElementChild.focus();
    savePreference(null);
  });

  // Checkout only switches views. No accounts, payment details or network calls.
  const method = () => find('input[name="method"]:checked').value;
  function showOptions() {
    find("#cardOptions").hidden = method() !== "Card";
    find("#bankOptions").hidden = method() !== "Bank transfer";
  }
  checkout.addEventListener("change", () => {
    showOptions();
    effects.play("click");
  });
  start.addEventListener("click", () => {
    const amount = pesos(selectedPlan.price);
    find("#orderPlan").textContent = selectedPlan.name;
    find("#orderPrice").textContent = amount + " / month";
    find("#simulatePayment").textContent = "Simulate " + amount + " payment";
    find('input[value="GCash"]').checked = true;
    for (const select of checkout.querySelectorAll("select")) select.selectedIndex = 0;
    showOptions();
    showStep(checkout, "Checkout", "Try a payment method. No money will move and no account details are needed.");
    find('input:checked').focus();
  });
  find("#simulatePayment").addEventListener("click", () => {
    let payment = method();
    if (payment === "Bank transfer") payment += " · " + find("#demoBank").value;
    if (payment === "Card") payment = find("#demoNetwork").value + " · " + find("#demoCard").value;
    find("#receiptPlan").textContent = selectedPlan.name + " · Monthly";
    find("#receiptPrice").textContent = pesos(selectedPlan.price);
    find("#receiptMethod").textContent = payment;
    showStep(receipt, "Demo Receipt", "Simulation complete. No payment was made or subscription activated.");
    find("#planTitle").focus();
  });
  find("#cancelCheckout").addEventListener("click", showPlans);
  find("#finishDemo").addEventListener("click", showPlans);
  find(".panel-close").addEventListener("click", () => dialog.close());
  // Let the browser handle the radio buttons, dropdowns and Escape.
  dialog.addEventListener("keydown", event => {
    if (event.target.matches("input, select") || event.key === "Escape" || event.ctrlKey || event.metaKey) {
      event.stopPropagation();
    }
  });
  dialog.addEventListener("close", () => trigger.focus({ preventScroll: true }));
})();
