export class Economy {
  constructor(money = 500) {
    this.money = money;
    this.spent = 0;
  }
  canAfford(cost) {
    return this.money >= cost;
  }
  charge(cost) {
    if (!this.canAfford(cost)) return false;
    this.money -= cost;
    this.spent += cost;
    return true;
  }
  income(amount) {
    this.money += amount;
  }
  refund(amount) {
    this.money += amount;
  }
  update(dt, maintenance) {
    this.money -= maintenance * dt;
  }
  serialize() {
    return { money: this.money, spent: this.spent };
  }
  restore(data) {
    this.money = data.money;
    this.spent = data.spent;
  }
}
