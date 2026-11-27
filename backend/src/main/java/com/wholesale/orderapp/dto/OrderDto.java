package com.wholesale.orderapp.dto;

import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

import java.util.List;

public class OrderDto {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CreateOrderRequest {
        private Long shopId;
        private Long userId;
        private String salesRepName;
        private String notes;
        private List<CreateOrderItemRequest> items;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CreateOrderItemRequest {
        private Long productId;
        private Integer quantity;
        private Integer free;
        private Double rate; // Optional base rate or override
        private Double netRate; // Rate entered during order taking (inclusive of tax)
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateOrderStatusRequest {
        private String status;
    }
}
