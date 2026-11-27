package com.wholesale.orderapp.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.ToString;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "order_items")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false)
    @JsonBackReference
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Order order;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(name = "product_name", nullable = false)
    private String productName;

    @Column(name = "hsn_code")
    private String hsnCode;

    @Column(nullable = false)
    private Integer quantity;

    @Column(nullable = false)
    private Integer free = 0;

    @Column(name = "net_rate", nullable = false)
    private Double netRate; // Rate entered/charged per unit (tax inclusive)

    @Column(name = "rate", nullable = false)
    private Double rate; // Derived base price per unit before tax

    @Column(name = "tax_gst", nullable = false)
    private Double taxGst; // GST percentage

    @Column(name = "tax_amount", nullable = false)
    private Double taxAmount; // Total GST for this line

    @Column(nullable = false)
    private Double amount; // Line total (quantity * netRate)

    @PrePersist
    @PreUpdate
    public void calculateAmounts() {
        if (quantity == null || quantity < 1) {
            quantity = 1;
        }
        if (free == null || free < 0) {
            free = 0;
        }
        if (netRate == null) {
            netRate = 0.0;
        }
        if (taxGst == null) {
            taxGst = 0.0;
        }

        // Reverse tax formula: Rate = Net Rate / (1 + GST%)
        double divisor = 1.0 + (taxGst / 100.0);
        double calculatedRate = divisor > 0 ? (netRate / divisor) : netRate;
        this.rate = Math.round(calculatedRate * 100.0) / 100.0;

        // Line amount
        this.amount = Math.round((quantity * netRate) * 100.0) / 100.0;

        // Total tax for line
        double totalLineBase = this.rate * quantity;
        this.taxAmount = Math.round((this.amount - totalLineBase) * 100.0) / 100.0;
    }
}
