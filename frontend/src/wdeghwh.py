class Car:
    def __init__(self,model,year):
        self.model = model
        self.year = year
    def get_year(self):
        return self.year
    def set_year(self,new_year):
        self.year = new_year
    def __str__(self):
        return f"Car(model={self.model},year = {self.year})"

c1 = Car('verna',1945)
print(c1)
print(c1.get_year())
a = int(input("enter year:"))
c1.set_year(a)