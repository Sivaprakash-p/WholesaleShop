package com.wholesale.orderapp.entity;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_number", unique = true, nullable = false)
    private String orderNumber;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "shop_id", nullable = false)
    private Shop shop;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id")
    private User user; // Sales representative

    @Column(name = "sales_rep_name")
    private String salesRepName;

    @Column(name = "order_date", nullable = false)
    private LocalDate orderDate;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private String status = "PENDING"; // PENDING, CONFIRMED, DISPATCHED, DELIVERED, CANCELLED

    @Column(name = "total_quantity", nullable = false)
    private Integer totalQuantity = 0;

    @Column(name = "total_free", nullable = false)
    private Integer totalFree = 0;

    @Column(name = "total_tax_amount", nullable = false)
    private Double totalTaxAmount = 0.0;

    @Column(name = "grand_total", nullable = false)
    private Double grandTotal = 0.0;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @JsonManagedReference
    private List<OrderItem> items = new ArrayList<>();

    public void addItem(OrderItem item) {
        items.add(item);
        item.setOrder(this);
    }

    public void removeItem(OrderItem item) {
        items.remove(item);
        item.setOrder(null);
    }

    @PrePersist
    @PreUpdate
    public void calculateTotals() {
        if (orderDate == null) {
            orderDate = LocalDate.now();
        }
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (status == null || status.trim().isEmpty()) {
            status = "PENDING";
        }
        if (items != null && !items.isEmpty()) {
            int qtySum = 0;
            int freeSum = 0;
            double taxSum = 0.0;
            double totalSum = 0.0;

            for (OrderItem item : items) {
                if (item.getQuantity() != null) qtySum += item.getQuantity();
                if (item.getFree() != null) freeSum += item.getFree();
                if (item.getTaxAmount() != null) taxSum += item.getTaxAmount();
                if (item.getAmount() != null) totalSum += item.getAmount();
            }

            this.totalQuantity = qtySum;
            this.totalFree = freeSum;
            this.totalTaxAmount = Math.round(taxSum * 100.0) / 100.0;
            this.grandTotal = Math.round(totalSum * 100.0) / 100.0;
        } else {
            if (totalQuantity == null) totalQuantity = 0;
            if (totalFree == null) totalFree = 0;
            if (totalTaxAmount == null) totalTaxAmount = 0.0;
            if (grandTotal == null) grandTotal = 0.0;
        }
    }
}
